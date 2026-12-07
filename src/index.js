// @xeplr/ui-connections — the Connections page of a xeplr app, over
// @xeplr/connections' routes. Use the page as it is, the controller with your
// own design, or the model with no React at all.

// Model (also alone: '@xeplr/ui-connections/model')
export * from './model.js'
// Controller
export { useConnections } from './useConnections.js'
// Design and its rules
export { ConnectionsScreen } from './designs/ConnectionsScreen.jsx'
export { CONNECTIONS_RULES } from './validateDesign.js'
// Page
export { ConnectionsPage } from './pages.jsx'
