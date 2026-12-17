import Foundation

class ContentBlockerRequestHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        guard let url = Bundle.main.url(forResource: "blockerList", withExtension: "json"),
              let attachment = NSItemProvider(contentsOf: url) else {
            let error = NSError(domain: "StopTheNag.ContentBlocker", code: 1, userInfo: [
                NSLocalizedDescriptionKey: "The extension could not open its bundled blocking rules."
            ])
            context.cancelRequest(withError: error)
            return
        }

        let item = NSExtensionItem()
        item.attachments = [attachment]
        context.completeRequest(returningItems: [item], completionHandler: nil)
    }
}
