# EchoCall

A two-person WebRTC voice-calling website hosted on GitHub Pages with Firebase signaling.

## Configure
1. Create a Firebase project at https://console.firebase.google.com/.
2. Add a Web app and copy its configuration into `firebase-config.js`.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Cloud Firestore** database, and publish the supplied `firestore.rules`.
5. In Firebase Authentication settings, add your deployed GitHub Pages hostname to **Authorized domains** if required.
6. Commit the six files to a GitHub repository.
7. In GitHub **Settings → Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`, and save.
8. Open the GitHub Pages HTTPS URL on two separate devices or browsers. On device A create a room; share the invitation with device B; device B clicks Join voice call.

## Important
- HTTPS is required for microphone access (localhost is also allowed for development).
- Add a TURN server with temporary credentials to `iceServers` for dependable connections across carrier-grade NAT, corporate firewalls, and restrictive networks.
- Firestore may require a billing plan depending on usage. TURN bandwidth also costs money.
- This is a functional starter implementation, not an audited production calling service. Before public launch, implement robust participant admission via trusted backend transactions, expired-room cleanup, TURN credential issuance, monitoring, abuse protection, and reconnect logic.
- Room URLs are secret invitations. Do not publish them.
