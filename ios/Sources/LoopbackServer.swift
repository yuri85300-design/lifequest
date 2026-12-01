import Foundation
import Network

/// Serves immutable bundle files only. No uploads, APIs, directory listings or LAN binding.
final class LoopbackServer {
    static let port: UInt16 = 18764
    static let origin = URL(string: "http://127.0.0.1:18764/")!
    private let root: URL
    private let queue = DispatchQueue(label: "prime.ios.loopback")
    private var listener: NWListener?
    init(root: URL) { self.root = root.standardizedFileURL }

    func start(onReady: @escaping (Result<Void, Error>) -> Void) throws {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: Self.port)!)
        let listener = try NWListener(using: parameters)
        self.listener = listener
        listener.stateUpdateHandler = { state in
            switch state {
            case .ready: DispatchQueue.main.async { onReady(.success(())) }
            case .failed(let error): DispatchQueue.main.async { onReady(.failure(error)) }
            default: break
            }
        }
        listener.newConnectionHandler = { [weak self] connection in
            guard let self = self else { connection.cancel(); return }
            connection.start(queue: self.queue)
            self.receive(connection, accumulated: Data())
            self.queue.asyncAfter(deadline: .now() + 30) { connection.cancel() }
        }
        listener.start(queue: queue)
    }

    private func receive(_ connection: NWConnection, accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, complete, error in
            guard let self = self, error == nil else { connection.cancel(); return }
            var buffer = accumulated
            if let data = data { buffer.append(data) }
            guard buffer.count <= 32768 else { self.respond(connection, status: "431 Request Header Fields Too Large"); return }
            if let end = buffer.range(of: Data("\r\n\r\n".utf8)) {
                let header = String(data: buffer[..<end.lowerBound], encoding: .utf8) ?? ""
                self.handle(connection, header: header)
            } else if complete { connection.cancel() }
            else { self.receive(connection, accumulated: buffer) }
        }
    }

    private func handle(_ connection: NWConnection, header: String) {
        let lines = header.components(separatedBy: "\r\n")
        let request = (lines.first ?? "").split(separator: " ")
        guard request.count == 3 else { respond(connection, status: "400 Bad Request"); return }
        let method = String(request[0])
        guard method == "GET" || method == "HEAD" else { respond(connection, status: "405 Method Not Allowed"); return }
        let host = lines.dropFirst().first { $0.lowercased().hasPrefix("host:") }?
            .dropFirst(5).trimmingCharacters(in: .whitespaces)
        guard host == "127.0.0.1:18764" else { respond(connection, status: "403 Forbidden"); return }
        let target = String(request[1])
        guard target.hasPrefix("/"), !target.hasPrefix("//"),
              let decoded = target.components(separatedBy: "?")[0].removingPercentEncoding,
              !decoded.contains("\\"), !decoded.contains("\0") else {
            respond(connection, status: "400 Bad Request"); return
        }
        let segments = decoded.split(separator: "/")
        guard !segments.contains(where: { $0 == "." || $0 == ".." || $0.hasPrefix(".") }) else {
            respond(connection, status: "403 Forbidden"); return
        }
        let relative = segments.isEmpty ? "index.html" : segments.joined(separator: "/")
        let file = root.appendingPathComponent(relative).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"),
              let body = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            respond(connection, status: "404 Not Found"); return
        }
        let types = ["html":"text/html; charset=utf-8", "js":"text/javascript; charset=utf-8", "css":"text/css; charset=utf-8", "json":"application/json", "webp":"image/webp", "png":"image/png", "jpg":"image/jpeg", "jpeg":"image/jpeg", "svg":"image/svg+xml", "woff2":"font/woff2", "mp3":"audio/mpeg", "wav":"audio/wav", "bin":"application/octet-stream"]
        respond(connection, status: "200 OK", type: types[file.pathExtension.lowercased()] ?? "application/octet-stream", body: body, head: method == "HEAD")
    }

    private func respond(_ connection: NWConnection, status: String, type: String = "text/plain", body: Data = Data(), head: Bool = false) {
        let header = "HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n"
        connection.send(content: Data(header.utf8), completion: .contentProcessed { error in
            guard error == nil, !head, !body.isEmpty else { connection.cancel(); return }
            connection.send(content: body, completion: .contentProcessed { _ in connection.cancel() })
        })
    }

    deinit { listener?.cancel() }
}
