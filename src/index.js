// @xeplr/ui-connections — the Connections page of a xeplr app, over
// @xeplr/connections' routes. Use the page as it is, the controller with your
// own design, or the model with no React at all.

// Model (also alone: '@xeplr/ui-connections/model')
export * from './model.js'
// Controllers
export { useConnections } from './useConnections.js'
export { useConnectionFields } from './useConnectionFields.js'
export { useConnectionForm } from './useConnectionForm.js'
export { useNewConnection } from './useNewConnection.js'
// Designs and their rules
export { ConnectionsScreen, ConnectionForm, NewConnectionScreen } from './designs/ConnectionsScreen.jsx'
export { ConnectionFields } from './designs/ConnectionFields.jsx'
export { CONNECTIONS_RULES, CONNECTION_FORM_RULES } from './validateDesign.js'
// Page
export { ConnectionsPage, NewConnectionPage } from './pages.jsx'
