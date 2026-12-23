// Loopback transport tests. Optional Firefox tests use a fixed marker and synthetic data.
package main

import (
	"bufio"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"os"
	"regexp"
	"slices"
	"time"
)

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	loop := net.IPv4(127, 0, 0, 1)
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	must(err)
	now := time.Now()
	template := &x509.Certificate{SerialNumber: big.NewInt(1), IPAddresses: []net.IP{loop},
		NotBefore: now.Add(-time.Minute), NotAfter: now.Add(time.Hour),
		KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	format := "cents"
	if len(os.Args) == 2 && slices.Contains([]string{"--text", "--json", "--bytes"}, os.Args[1]) {
		format = os.Args[1][2:]
	}
	binary := format != "cents"
	records := binary || len(os.Args) == 2 && os.Args[1] == "--records"
	positive := records || (len(os.Args) == 2 && os.Args[1] == "--firefox")
	// Public ordinal identifies a test session on the private host pipe only.
	sessions := make(map[string]int)
	const cookieName = "__Host-QSTrial"
	var host *bufio.Reader
	var uploads *os.File
	if records {
		uploads = os.NewFile(4, "uploads")
		defer uploads.Close()
		pipe := os.NewFile(3, "host")
		defer pipe.Close()
		host = bufio.NewReaderSize(pipe, 1024)
	}
	issuer, signer := template, key
	var root []byte
	if positive {
		signer, err = ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
		must(err)
		issuer = &x509.Certificate{SerialNumber: big.NewInt(2), NotBefore: template.NotBefore, NotAfter: template.NotAfter,
			IsCA: true, BasicConstraintsValid: true, MaxPathLenZero: true, KeyUsage: x509.KeyUsageCertSign}
		issuer.Subject.CommonName = "QuantumShield temporary loopback CA"
		root, err = x509.CreateCertificate(rand.Reader, issuer, issuer, &signer.PublicKey, signer)
		must(err)
	}
	der, err := x509.CreateCertificate(rand.Reader, template, issuer, &key.PublicKey, signer)
	must(err)
	operationPattern := regexp.MustCompile("^[0-9a-f]{32}$")
	var stats struct{ Hello, TLS13, Hybrid, Accepted, CertificateAlerts, VerifiedGroup, Responses, Records, Denied, Missing, Stored, Invalid, Receipts, Dropped int }
	cfg := &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}},
		MinVersion: tls.VersionTLS13, MaxVersion: tls.VersionTLS13,
		CurvePreferences: []tls.CurveID{tls.X25519MLKEM768}, SessionTicketsDisabled: true,
		GetConfigForClient: func(hello *tls.ClientHelloInfo) (*tls.Config, error) {
			stats.Hello++
			if slices.Contains(hello.SupportedVersions, tls.VersionTLS13) {
				stats.TLS13++
			}
			if slices.Contains(hello.SupportedCurves, tls.X25519MLKEM768) {
				stats.Hybrid++
			}
			return nil, nil
		}}
	listener, err := net.ListenTCP("tcp4", &net.TCPAddr{IP: loop})
	must(err)
	defer listener.Close()
	fmt.Println(listener.Addr().(*net.TCPAddr).Port)
	if positive {
		fmt.Println(base64.StdEncoding.EncodeToString(root))
	}
	// Close only the listener on shutdown. Finish any in-flight handshake first.
	go func() { var end [1]byte; _, _ = os.Stdin.Read(end[:]); listener.Close() }()
	for {
		c, e := listener.Accept()
		if e != nil {
			break
		}
		must(c.SetDeadline(time.Now().Add(4 * time.Second)))
		session := tls.Server(c, cfg)
		if err := session.Handshake(); err == nil {
			stats.Accepted++
			state := session.ConnectionState()
			if positive && !state.DidResume && state.Version == tls.VersionTLS13 && state.CurveID == tls.X25519MLKEM768 {
				stats.VerifiedGroup++
				req, err := http.ReadRequest(bufio.NewReader(io.LimitReader(session, 8192)))
				if err == nil && req.Method == "GET" && req.RequestURI == "/" && req.Host == listener.Addr().String() {
					headers := ""
					if records {
						if len(sessions) >= 8 {
							session.Close()
							continue
						}
						var token [32]byte
						_, err = rand.Read(token[:])
						must(err)
						cookie := http.Cookie{Name: cookieName, Value: base64.RawURLEncoding.EncodeToString(token[:]), Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode}
						sessions[cookie.Value] = len(sessions) + 1
						headers = fmt.Sprintf("Set-Cookie: %s\r\nX-Trial-Session: %d\r\n", cookie.String(), sessions[cookie.Value])
					}
					_, err = fmt.Fprint(session, "HTTP/1.1 200 OK\r\n", headers, "Content-Type: text/plain\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 5\r\n\r\nQS-22")
					must(err)
					stats.Responses++
				} else if records && err == nil && req.Method == "POST" && (req.RequestURI == "/read" || req.RequestURI == "/submit" || req.RequestURI == "/receipt") && req.Host == listener.Addr().String() && req.Header.Get("Origin") == "https://"+req.Host && len(req.TransferEncoding) == 0 {
					cookies := req.CookiesNamed(cookieName)
					if len(cookies) != 1 || sessions[cookies[0].Value] == 0 {
						_, err = fmt.Fprint(session, "HTTP/1.1 403 Forbidden\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
						must(err)
						stats.Missing++
						session.Close()
						continue
					}
					write := req.RequestURI == "/submit"
					receipt := req.RequestURI == "/receipt"
					ids := req.Header.Values("X-Trial-Operation")
					invalidID := (receipt || write) && (len(ids) != 1 || !operationPattern.MatchString(ids[0]) || ids[0] == "00000000000000000000000000000000")
					validSize := req.ContentLength == 4
					if binary {
						validSize = req.ContentLength >= 1 && req.ContentLength <= 200
					}
					if invalidID || !slices.Equal(req.Header.Values("X-Trial-Format"), []string{format}) || (write && (!validSize || req.Header.Get("Content-Type") != "application/octet-stream")) || (!write && req.ContentLength != 0) {
						_, err = fmt.Fprint(session, "HTTP/1.1 400 Bad Request\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
						must(err)
						stats.Invalid++
						session.Close()
						continue
					}
					if write {
						input := make([]byte, req.ContentLength)
						if _, err = io.ReadFull(req.Body, input[:]); err != nil {
							session.Close()
							continue
						}
						_, err = uploads.Write(input[:])
						clear(input[:])
						must(err)
						fmt.Println("submit", sessions[cookies[0].Value], len(input), ids[0])
					} else if receipt {
						fmt.Println("receipt", sessions[cookies[0].Value], ids[0])
					} else {
						fmt.Println("read", sessions[cookies[0].Value])
					}
					body, err := host.ReadSlice('\n')
					must(err)
					body = body[:len(body)-1]
					if len(body) == 0 {
						_, err = fmt.Fprint(session, "HTTP/1.1 403 Forbidden\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
						stats.Denied++
					} else if receipt {
						if string(body) != "stored" {
							session.Close()
							continue
						}
						_, err = fmt.Fprintf(session, "HTTP/1.1 200 OK\r\nX-Trial-Operation: %s\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n", ids[0])
						stats.Receipts++
					} else if write {
						if string(body) == "drop" {
							stats.Dropped++
							session.Close()
							continue
						}
						if string(body) != "stored" {
							session.Close()
							continue
						}
						_, err = fmt.Fprint(session, "HTTP/1.1 201 Created\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
						stats.Stored++
					} else {
						_, err = fmt.Fprintf(session, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: %d\r\n\r\n", len(body))
						if err == nil {
							_, err = session.Write(body)
						}
						clear(body)
						stats.Records++
					}
					must(err)
				}
			}
		} else {
			switch err.Error() {
			case "remote error: tls: bad certificate", "remote error: tls: unknown certificate authority", "remote error: tls: unknown certificate":
				stats.CertificateAlerts++
			}
		}
		session.Close()
	}
	must(json.NewEncoder(os.Stdout).Encode(stats))
}
