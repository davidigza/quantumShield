// Test-only independent Go TLS peer. Never import this into a product build.
package main

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"os"
	"time"
)

func check(ok bool) {
	if !ok {
		panic("independent peer verification failed")
	}
}

func reverse(clientCert string) {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	check(err == nil)
	now := time.Now()
	template := &x509.Certificate{SerialNumber: big.NewInt(2), DNSNames: []string{"reverse.invalid"},
		Subject: pkix.Name{CommonName: "reverse.invalid"}, NotBefore: now.Add(-time.Minute), NotAfter: now.Add(time.Hour),
		KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, err := x509.CreateCertificate(rand.Reader, template, template, &key.PublicKey, key)
	check(err == nil)
	clients := x509.NewCertPool()
	check(clients.AppendCertsFromPEM([]byte(clientCert)))
	cfg := &tls.Config{ClientCAs: clients, ClientAuth: tls.RequireAndVerifyClientCert,
		Certificates:           []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}},
		SessionTicketsDisabled: true, MinVersion: tls.VersionTLS13, MaxVersion: tls.VersionTLS13,
		CurvePreferences: []tls.CurveID{tls.X25519MLKEM768}}
	listener, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1)})
	check(err == nil)
	defer listener.Close()
	check(listener.SetDeadline(time.Now().Add(10*time.Second)) == nil)
	fmt.Println(listener.Addr().(*net.TCPAddr).Port, base64.StdEncoding.EncodeToString(der))
	conn, err := listener.Accept()
	check(err == nil)
	defer conn.Close()
	check(conn.SetDeadline(time.Now().Add(5*time.Second)) == nil)
	channel := tls.Server(conn, cfg)
	defer channel.Close()
	check(channel.HandshakeContext(context.Background()) == nil)
	state := channel.ConnectionState()
	check(state.Version == tls.VersionTLS13 && state.CurveID == tls.X25519MLKEM768 &&
		len(state.VerifiedChains) > 0 && !state.DidResume)
	var request [1]byte
	_, err = io.ReadFull(channel, request[:])
	check(err == nil && request[0] == 1)
	n, err := channel.Write([]byte{2})
	check(err == nil && n == 1)
}

func main() {
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	check(err == nil)
	now := time.Now()
	template := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "synthetic client"},
		NotBefore: now.Add(-time.Minute), NotAfter: now.Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}}
	der, err := x509.CreateCertificate(rand.Reader, template, template, &key.PublicKey, key)
	check(err == nil)
	fmt.Println(base64.StdEncoding.EncodeToString(der))
	var setup struct {
		Port          int
		Certificate   string
		ReverseClient string
	}
	check(json.NewDecoder(io.LimitReader(os.Stdin, 8192)).Decode(&setup) == nil)
	check(setup.Port > 0 && setup.Port <= 65535)
	roots := x509.NewCertPool()
	check(roots.AppendCertsFromPEM([]byte(setup.Certificate)))
	cfg := &tls.Config{RootCAs: roots, ServerName: "managed.invalid",
		Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}},
		MinVersion:   tls.VersionTLS13, MaxVersion: tls.VersionTLS13, CurvePreferences: []tls.CurveID{tls.X25519MLKEM768}}
	for _, mode := range []string{"valid", "no-client", "identity", "group", "valid"} {
		opts := cfg.Clone()
		switch mode {
		case "no-client":
			opts.Certificates = nil
		case "identity":
			opts.ServerName = "other.invalid"
		case "group":
			opts.CurvePreferences = []tls.CurveID{tls.X25519}
		}
		transport := &http.Transport{TLSClientConfig: opts, DisableKeepAlives: true, DisableCompression: true}
		client := http.Client{Transport: transport, Timeout: 5 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		res, err := client.Get(fmt.Sprintf("https://127.0.0.1:%d/", setup.Port))
		if mode != "valid" {
			check(err != nil && res == nil)
			continue
		}
		check(err == nil && res.StatusCode == 200 && res.TLS != nil)
		check(res.TLS.Version == tls.VersionTLS13 && res.TLS.CurveID == tls.X25519MLKEM768 &&
			len(res.TLS.VerifiedChains) > 0 && !res.TLS.DidResume)
		b, err := io.ReadAll(io.LimitReader(res.Body, 5))
		res.Body.Close()
		check(err == nil && bytes.Equal(b, []byte{1, 2, 3, 4}))
	}
	reverse(setup.ReverseClient)
	fmt.Println("verified")
}
