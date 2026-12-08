import UIKit
import WebKit

final class KioskViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private static let pageAddress = URL(string: "https://systemrefugee.github.io/curlown/")!
    private static let retrySeconds: TimeInterval = 3

    private lazy var webView = makeWebView()

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.frame = view.bounds
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(webView)
        loadPage()
    }

    private func makeWebView() -> WKWebView {
        let configuration = WKWebViewConfiguration()
        // with Info.plist's WKAppBoundDomains, lets the page's service worker (its offline copy) run
        configuration.limitsNavigationsToAppBoundDomains = true
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        return webView
    }

    private func loadPage() {
        webView.load(URLRequest(url: Self.pageAddress))
    }

    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        decisionHandler(origin.host == Self.pageAddress.host ? .grant : .deny)
    }

    // The first launch without Wi-Fi, before the service worker holds a copy.
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.retrySeconds) { [weak self] in self?.loadPage() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadPage()
    }
}
