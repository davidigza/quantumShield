import SwiftUI

@main
struct FacePilotApp: App {
    var body: some Scene { WindowGroup { PilotView() } }
}

extension Outcome {
    var label: String {
        switch self {
        case .enrolled: "Registro creado. Verifícalo con Face ID."
        case .verified: "Registro verificado con Face ID."
        case .revoked: "Registro revocado. Vuelve a verificar para comprobarlo."
        case .duplicate: "Ya existe un registro. Se ha conservado."
        case .unavailable: "Face ID o el llavero no están disponibles."
        case .missing: "Registro ausente o invalidado."
        case .denied: "Autorización denegada."
        case .cancelled: "Operación cancelada."
        case .expired: "Han transcurrido 60 segundos. Operación caducada."
        case .storage: "Error del llavero. Comprueba el registro."
        case .invalid: "Registro no válido."
        case .busy: "Operación en curso."
        }
    }
}

struct PilotView: View {
    @Environment(\.scenePhase) private var phase
    @State private var session = Presentation()
    @State private var confirm = false

    private func start(_ action: Action) {
        guard phase == .active else { return }
        let request = Request(FaceStore(action))
        guard session.begin(request) else { return }
        Task {
            let outcome = await request.run(action)
            session.finish(request, outcome)
        }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Label("Face ID y llavero", systemImage: "faceid")
                        .font(.title2.bold())
                    Text("Prueba local con un único registro sintético. Sin sincronización ni recuperación automática.")
                        .foregroundStyle(.secondary)
                }
                Section("Prueba en este iPhone") {
                    Button("Crear registro", systemImage: "plus.circle") { start(.enroll) }
                    Button("Verificar con Face ID", systemImage: "checkmark.shield") { start(.verify) }
                    Button("Revocar registro", systemImage: "trash", role: .destructive) { confirm = true }
                }.disabled(session.active != nil)
                Section("Resultado") {
                    if let active = session.active {
                        ProgressView("Esperando autorización…")
                        Button("Cancelar", role: .cancel) { active.cancel() }
                    } else {
                        Text(session.result?.label ?? "Crea un registro o verifica uno existente.")
                    }
                }
            }
            .navigationTitle("QuantumShield")
            .confirmationDialog("¿Eliminar el registro sintético de este dispositivo?", isPresented: $confirm,
                                titleVisibility: .visible) {
                Button("Revocar con Face ID", role: .destructive) { start(.revoke) }
            }
            .onChange(of: phase) { _, value in
                if value == .background {
                    session.background()
                    confirm = false
                }
            }
        }
    }
}
