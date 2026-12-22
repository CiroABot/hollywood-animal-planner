import Cocoa
import WebKit
#if canImport(FoundationModels)
import FoundationModels
#endif

/// One line of text from a model on this Mac: LM Studio or Ollama when open, otherwise Apple's own.
enum Titles {
    static func json(_ url: String, _ body: [String: Any]? = nil, wait: Double) async -> [String: Any]? {
        var request = URLRequest(url: URL(string: url)!, timeoutInterval: wait)
        if let body {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        }
        guard let (data, answer) = try? await URLSession.shared.data(for: request), (answer as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    static func ask(_ system: String, _ prompt: String) async -> String? {
        for base in ["http://127.0.0.1:1234/v1", "http://127.0.0.1:11434/v1"] {
            let models = await json(base + "/models", wait: 0.8)?["data"] as? [[String: Any]] ?? []
            guard let model = models.compactMap({ $0["id"] as? String }).first(where: { !$0.lowercased().contains("embed") }) else { continue }
            let talk = [["role": "system", "content": system], ["role": "user", "content": prompt]]
            let answer = await json(base + "/chat/completions", ["model": model, "messages": talk, "temperature": 0.9, "max_tokens": 200], wait: 20)
            if let text = ((answer?["choices"] as? [[String: Any]])?.first?["message"] as? [String: Any])?["content"] as? String { return text }
        }
        #if canImport(FoundationModels)
        if #available(macOS 26, *), case .available = SystemLanguageModel.default.availability {
            return try? await LanguageModelSession(instructions: system).respond(to: prompt, options: GenerationOptions(temperature: 0.9, maximumResponseTokens: 24)).content
        }
        #endif
        return nil
    }
}

/// Reads the game, the installed mods and the saves for the page. Never writes to them.
final class GameFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "planner"
    let files = FileManager.default
    let home = FileManager.default.homeDirectoryForCurrentUser
    let web = Bundle.main.resourceURL!.appendingPathComponent("web")
    var env: [String: String] { ProcessInfo.processInfo.environment }

    var userData: URL { env["HA_USERDATA"].map { URL(fileURLWithPath: $0) } ?? home.appendingPathComponent("Library/Application Support/com.Weappy.Hollywood-Animal") }
    var game: URL? {
        if let path = env["HA_GAME"] { return URL(fileURLWithPath: path) }
        let steam = home.appendingPathComponent("Library/Application Support/Steam")
        var libraries = [steam.path]
        if let list = try? String(contentsOf: steam.appendingPathComponent("steamapps/libraryfolders.vdf"), encoding: .utf8) {
            libraries += list.split(separator: "\n").filter { $0.contains("\"path\"") }.compactMap { $0.split(separator: "\"").last.map(String.init) }
        }
        return libraries.map { URL(fileURLWithPath: $0).appendingPathComponent("steamapps/common/Hollywood Animal") }.first { files.fileExists(atPath: $0.path) }
    }

    func modified(_ url: URL) -> Double {
        ((try? files.attributesOfItem(atPath: url.path))?[.modificationDate] as? Date).map { ($0.timeIntervalSince1970 * 1000).rounded() } ?? 0
    }

    func answer(_ parts: [String]) -> Data? {
        guard let kind = parts.first, !parts.contains("..") else { return nil }
        let name = parts.dropFirst().joined(separator: "/")
        let data = game?.appendingPathComponent("Hollywood Animal.app/Contents/Resources/Data/StreamingAssets/Data")
        switch kind {
        case "status": return status(data)
        case "config": return data.flatMap { try? Data(contentsOf: $0.appendingPathComponent("Configs/" + name)) }
        case "text": return data.flatMap { try? Data(contentsOf: $0.appendingPathComponent("Localization/\(name)/NON_EVENT.json")) }
        case "mod": return game.flatMap { try? Data(contentsOf: $0.appendingPathComponent("Mods/" + name)) }
        case "save": return try? Data(contentsOf: userData.appendingPathComponent("Saves/Profiles/" + name))
        default: return nil
        }
    }

    func status(_ data: URL?) -> Data? {
        let tags = data?.appendingPathComponent("Configs/TagData.json")
        let mods = ["elements", "names"].filter { m in game.map { files.fileExists(atPath: $0.appendingPathComponent("Mods/\(m).json").path) } ?? false }
        let settings = (try? Data(contentsOf: userData.appendingPathComponent("Data/Settings/Player.json"))).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
        let profiles = userData.appendingPathComponent("Saves/Profiles")
        var saves: [[String: Any]] = []
        for profile in (try? files.contentsOfDirectory(atPath: profiles.path)) ?? [] {
            let folder = profiles.appendingPathComponent(profile)
            for file in (try? files.contentsOfDirectory(atPath: folder.path)) ?? [] where file.hasSuffix(".json") {
                saves.append(["id": profile + "/" + file, "name": String(file.dropLast(5)), "time": modified(folder.appendingPathComponent(file))])
            }
        }
        saves.sort { ($0["time"] as! Double) > ($1["time"] as! Double) }
        let stamps = ([tags] + mods.map { game?.appendingPathComponent("Mods/\($0).json") }).compactMap { $0 }.map { String(modified($0)) }
        return try? JSONSerialization.data(withJSONObject: [
            "game": tags.map { files.fileExists(atPath: $0.path) } ?? false, "mods": mods, "saves": saves,
            "language": (settings?["LanguageID"] as? [String: Any])?["val"] as? String ?? "ENG", "stamp": stamps.joined(separator: ","),
        ])
    }

    private var stopped = Set<ObjectIdentifier>()
    func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let parts = url.path.split(separator: "/").map(String.init)
        let id = ObjectIdentifier(task)
        stopped.remove(id)
        if parts == ["host", "title"] {
            let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
            // URLSearchParams writes spaces as plus signs.
            let value = { (name: String) in (query.first { $0.name == name }?.value ?? "").replacingOccurrences(of: "+", with: " ") }
            Task { @MainActor in finish(task, id, url, await Titles.ask(value("system"), value("prompt")).map { Data($0.utf8) }, "text/plain") }
            return
        }
        DispatchQueue.global(qos: .userInitiated).async { [self] in
            let host = parts.first == "host"
            let path = parts.isEmpty ? "index.html" : parts.joined(separator: "/")
            let body = host ? answer(Array(parts.dropFirst())) : parts.contains("..") ? nil : try? Data(contentsOf: web.appendingPathComponent(path))
            let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "webp": "image/webp"]
            let type = host ? "application/json" : types[(path as NSString).pathExtension] ?? "application/json"
            DispatchQueue.main.async { [self] in finish(task, id, url, body, type) }
        }
    }
    /// A task the page gave up on must not be answered.
    func finish(_ task: WKURLSchemeTask, _ id: ObjectIdentifier, _ url: URL, _ body: Data?, _ type: String) {
        if stopped.remove(id) != nil { return }
        let head = HTTPURLResponse(url: url, statusCode: body == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type + (type == "image/webp" ? "" : "; charset=utf-8"), "Cache-Control": "no-store"])!
        task.didReceive(head)
        task.didReceive(body ?? Data())
        task.didFinish()
    }
    func webView(_ view: WKWebView, stop task: WKURLSchemeTask) { stopped.insert(ObjectIdentifier(task)) }
}

final class Planner: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    let source = GameFiles()

    func applicationDidFinishLaunching(_ note: Notification) {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(source, forURLScheme: GameFiles.scheme)
        let view = WKWebView(frame: .zero, configuration: setup)
        view.setValue(false, forKey: "drawsBackground")
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1240, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Hollywood Animal Planner"
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(red: 0.114, green: 0.118, blue: 0.125, alpha: 1)
        window.minSize = NSSize(width: 900, height: 560)
        window.contentView = view
        window.center()
        window.setFrameAutosaveName("planner")
        window.makeKeyAndOrderFront(nil)
        view.load(URLRequest(url: URL(string: GameFiles.scheme + "://app/")!))
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
}

func menu() -> NSMenu {
    let bar = NSMenu()
    func add(_ title: String, _ items: [(String, Selector?, String)]) {
        let menu = NSMenu(title: title)
        for (name, action, key) in items { menu.addItem(name.isEmpty ? .separator() : NSMenuItem(title: name, action: action, keyEquivalent: key)) }
        let item = NSMenuItem(); item.submenu = menu; bar.addItem(item)
    }
    add("Planner", [("Hide", #selector(NSApplication.hide(_:)), "h"), ("", nil, ""), ("Quit", #selector(NSApplication.terminate(_:)), "q")])
    add("Edit", [("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
    add("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w"), ("Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f")])
    return bar
}

let app = NSApplication.shared
let planner = Planner()
app.delegate = planner
app.mainMenu = menu()
app.setActivationPolicy(.regular)
app.run()
