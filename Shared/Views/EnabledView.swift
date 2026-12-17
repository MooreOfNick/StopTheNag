import SwiftUI

struct EnabledView: View {
    let reportWebsiteURL = URL(string: "https://github.com/MooreOfNick/StopTheNag/issues/new")!
    let creditsURL = URL(string: "https://github.com/MooreOfNick/StopTheNag#credits-and-licenses")!

    #if os(macOS)
    let verticalSpacing: CGFloat = 25
    #else
    let verticalSpacing: CGFloat = 40
    #endif
    
    var body: some View {
        VStack (alignment: .leading, spacing: verticalSpacing) {
            
            VStack (alignment: .leading, spacing: 5) {
                Text("Stop The Nag is on")
                    .font(.title)
                    .accessibilityIdentifier("extension enabled")
                 Text("You're now browsing without the nuisance.")
            }

            VStack (alignment: .leading, spacing: 10) {
                Text("Problem? ")
                    .bold() +
                Text("No problem! ")

                Link(destination: reportWebsiteURL, label: {
                    Text("Report website")
                        .underline()
                        .bold()
                        .foregroundColor(.primary)
                })
            }

            Link(destination: creditsURL, label: {
                Text("Credits and licenses")
                    .underline()
                    .foregroundColor(.primary)
            })
        }
    }
}

struct EnabledView_Previews: PreviewProvider {
    static var previews: some View {
        EnabledView()
    }
}
