import UIKit
import WebKit

@main
final class PrimeApp: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = PrimeController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class PrimeController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var web: WKWebView!
    private var server: LoopbackServer?
    private let status = UILabel()
    private var isSmoke = ProcessInfo.processInfo.arguments.contains("--prime-smoke")
    private var didProbe = false
    private let updates = URL(string: "https://github.com/yuri85300-design/lifequest/releases")!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.02, green: 0.04, blue: 0.07, alpha: 1)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let bridge = """
        (() => {
          Object.defineProperty(window, 'Native7Gigs', {value: Object.freeze({
            saveText(name, text) { window.webkit.messageHandlers.prime.postMessage({kind:'export',name:String(name),text:String(text)}); },
            checkForUpdates() { window.webkit.messageHandlers.prime.postMessage({kind:'updates'}); }
          }), writable:false, configurable:false});
        })();
        """
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(self, name: "prime")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor)
        ])
        status.textColor = .white
        status.backgroundColor = view.backgroundColor
        status.textAlignment = .center
        status.numberOfLines = 0
        status.accessibilityIdentifier = "primeStatus"
        status.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(status)
        NSLayoutConstraint.activate([
            status.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            status.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            status.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, multiplier: 0.9)
        ])
        status.text = "Chargement de 7 Gigs PRIME…"
        guard let root = Bundle.main.url(forResource: "Web", withExtension: nil) else {
            fail("Ressources du jeu absentes."); return
        }
        do {
            let server = LoopbackServer(root: root)
            self.server = server
            try server.start { [weak self] result in
                switch result {
                case .success: self?.web.load(URLRequest(url: LoopbackServer.origin))
                case .failure(let error): self?.fail("Serveur local indisponible : \(error.localizedDescription)")
                }
            }
        } catch { fail(error.localizedDescription) }
    }

    private func isLocal(_ url: URL?) -> Bool {
        url?.scheme == "http" && url?.host == "127.0.0.1" && url?.port == Int(LoopbackServer.port)
    }
    private func fail(_ message: String) { status.text = message; status.isHidden = false }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if isLocal(action.request.url) { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https" {
            UIApplication.shared.open(url)
        }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        status.isHidden = !isSmoke
        if isSmoke && !didProbe { didProbe = true; runSmoke() }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { fail(error.localizedDescription) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { fail(error.localizedDescription) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "prime", message.frameInfo.isMainFrame,
              isLocal(message.frameInfo.request.url),
              let body = message.body as? [String: Any], let kind = body["kind"] as? String else { return }
        if kind == "smoke", isSmoke, let stage = body["stage"] as? String {
            status.text = "SMOKE_RUNNING: " + stage
            NSLog("PRIME_IOS_STAGE %@", stage)
            return
        }
        if kind == "updates" { UIApplication.shared.open(updates); return }
        guard kind == "export", let name = body["name"] as? String, let text = body["text"] as? String,
              text.utf8.count <= 8 * 1024 * 1024, presentedViewController == nil else { return }
        let safe = name.unicodeScalars.map { CharacterSet.alphanumerics.contains($0) || "-_.".unicodeScalars.contains($0) ? String($0) : "_" }.joined()
        let filename = String(safe.prefix(90)).trimmingCharacters(in: CharacterSet(charactersIn: "."))
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let file = dir.appendingPathComponent(filename.isEmpty ? "prime-export.json" : filename)
            try Data(text.utf8).write(to: file, options: .atomic)
            let activity = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            activity.popoverPresentationController?.sourceView = view
            activity.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            activity.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: dir) }
            present(activity, animated: true)
        } catch { try? FileManager.default.removeItem(at: dir); fail("Export impossible : \(error.localizedDescription)") }
    }

    private func runSmoke() {
        let code = """
        let stage = 'runtime';
        const sleep = ms => new Promise(r=>setTimeout(r,ms));
        const report = value => window.webkit.messageHandlers.prime.postMessage({kind:'smoke',stage:value});
        const step = value => { stage=value; report(value); };
        const waitFor = async (predicate, ms=10000) => {
          const until=Date.now()+ms;
          while(Date.now()<until){if(predicate())return;await sleep(100);}
          if(!predicate())throw Error('condition not reached');
        };
        try {
          step('runtime');
          await waitFor(()=>document.querySelector('#app .home') && window.CARDS && window.StoryCinema283);
          if(!window.Native7Gigs || !window.isSecureContext || !window.crypto?.subtle) throw Error('native bridge or secure context unavailable');
          const ids=Object.keys(window.CARDS);
          if(ids.length!==150)throw Error('expected 150 cards, got '+ids.length);
          step('storage');
          localStorage.setItem('septgigs.__iosSmoke','ok');
          if(localStorage.getItem('septgigs.__iosSmoke')!=='ok') throw Error('localStorage write/read failed');
          localStorage.removeItem('septgigs.__iosSmoke');
          step('card-image');
          // LOCAL_FR_ART lives in the UI closure, not in the page-global scope.
          // The verified asset builder names files using the public engine card IDs.
          const image = new Image(); image.src='images_vf/'+encodeURIComponent(ids[0])+'.webp'; await image.decode();
          if(!image.naturalWidth || !image.naturalHeight)throw Error('card image is empty');
          step('worker');
          const worker = new Worker('ai-worker.js');
          try { await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('worker timeout')),15000);
            worker.onmessage=e=>{if(e.data.ready){clearTimeout(timeout);resolve();}};
            worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message||'worker error'));};
          }); } finally { worker.terminate(); }
          step('deck-lab');
          const lab = document.querySelector('[data-nav="decklab"]');
          if(!lab) throw Error('deck lab missing');
          lab.click(); await waitFor(()=>document.querySelector('#deckLabRun'));
          step('deck-replication');
          const setValue=(id,value)=>{const el=document.querySelector(id);if(!el)throw Error('missing '+id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
          const repeat=document.querySelector('#deckLabReplicate');
          if(!document.querySelector('#deckLabPopulation')?.checked)throw Error('population option missing');
          if(!repeat?.checked)throw Error('replication option missing or disabled');
          setValue('#deckLabVolume','10');setValue('#deckLabDepth','4');setValue('#deckLabGenerations','2');setValue('#deckLabPolicy','fast');
          document.querySelector('#deckLabCombine').checked=false;
          document.querySelector('#deckLabEvidence').checked=false;
          document.querySelector('#deckLabJoint').checked=false;
          document.querySelector('#deckLabRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('Analyse terminée'),240000);
          const reportText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!reportText.includes('lignées retenues')||!reportText.includes('Contre-épreuve indépendante')||!reportText.includes('Seconde série'))throw Error('replication result missing');
          step('metagame');
          setValue('#deckLabGenerations','1');
          document.querySelector('#deckMetaRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('Métagame terminé'),240000);
          const metaText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!metaText.includes('ligue directe')||!metaText.includes('Finaliste figé')||!metaText.includes('20/20 paires'))throw Error('metagame validation missing');
          step('hall-of-fame');
          const hallCount=document.querySelector('#deckHallCount')?.textContent||'';
          const saved=JSON.parse(localStorage.getItem('septgigs.deckMetaHallV1')||'null');
          if(!saved||saved.schema!==1||saved.entries.length<6||!hallCount.includes('champions distincts'))throw Error('hall persistence missing');
          setValue('#deckLabSeed','1');
          document.querySelector('#deckMetaRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('Métagame terminé'),300000);
          const hallText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!hallText.includes('72 duels historiques')||!hallText.includes('12/12 paires conclues'))throw Error('historical replay missing');
          step('genesis');
          document.querySelector('#deckGenesisRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('GENESIS terminé'),300000);
          const genesisText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!genesisText.includes('trios réalisables')||!genesisText.includes('Finaliste GENESIS')||!genesisText.includes('20/20 paires'))throw Error('genesis validation missing');
          step('omega');
          document.querySelector('#deckOmegaRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('OMEGA terminé'),300000);
          const omegaText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!omegaText.includes('11175 paires examinées')||!omegaText.includes('Quatre configurations')||!omegaText.includes('20/20 groupes comparables'))throw Error('omega validation missing');
          step('singularity');
          document.querySelector('#deckSingularityRun').click();
          await waitFor(()=>document.querySelector('#deckLabStatus')?.textContent?.includes('SINGULARITY terminé'),360000);
          const singularityText=document.querySelector('#deckLabReport')?.textContent||'';
          if(!singularityText.includes('Contribution de chaque maillon')||!singularityText.includes('Ordre de jeu observé')||!singularityText.includes('20/20 groupes comparables'))throw Error('singularity validation missing');
          step('campaign-hq');
          const hq = await window.StoryCinema283.ensureHQ();
          if(!hq || !window.StoryCinema283.isHQ()) {
            const detail=document.querySelector('[data-hq-status]')?.textContent || '';
            throw Error('HQ campaign install failed: '+detail);
          }
          return 'PRIME_IOS_SMOKE_PASS';
        } catch(e) {
          return 'SMOKE_FAIL ['+stage+']: '+String(e?.stack || e?.message || e).slice(0,600);
        }
        """
        web.callAsyncJavaScript(code, arguments: [:], in: nil, in: .page) { [weak self] result in
            switch result {
            case .success(let value):
                let message = value as? String ?? "SMOKE_FAIL: invalid probe result"
                self?.fail(message)
                NSLog("PRIME_IOS_PROBE %@", message)
            case .failure(let error):
                let info = error as NSError
                let message = "SMOKE_FAIL: " + info.localizedDescription + " " + String(describing: info.userInfo)
                self?.fail(message)
                NSLog("PRIME_IOS_PROBE %@", message)
            }
        }
    }
    deinit { web?.configuration.userContentController.removeScriptMessageHandler(forName: "prime") }
}
