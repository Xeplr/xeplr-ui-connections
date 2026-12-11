// WHAT A CONNECTIONS DESIGN MUST HAVE — a design missing any of these is not
// drawn: the page says what is missing instead (pages.jsx). `when` asks the
// controller what is open, so a rule counts only then.
// The form's own rules: the page's, and a host's popup's (NewConnectionPage).
export const CONNECTION_FORM_RULES = [
  { selector: '#xeplr-connections-form #xeplr-connections-label', label: 'The name box (id="xeplr-connections-label") inside the form (id="xeplr-connections-form")', when: (c) => Boolean(c.form && c.type) },
  { selector: '#xeplr-connections-form #xeplr-connections-save', label: 'The Save button (id="xeplr-connections-save") inside the form', when: (c) => Boolean(c.form && c.type) },
  { selector: '#xeplr-connections-form #xeplr-connections-try', label: 'The "Try it" button (id="xeplr-connections-try") inside the form', when: (c) => Boolean(c.form && c.type) },
  { selector: '#xeplr-connections-form input[type="password"], #xeplr-connections-form input[type="file"]', label: 'Secrets typed in a password box (or a key file chosen), never shown as text, inside the form',
    when: (c) => Boolean(c.form && c.fields.some((f) => f.kind === 'secret' || f.kind === 'file')) }
]

export const CONNECTIONS_RULES = [
  { selector: '#xeplr-connections-add', label: 'The "Add a connection" button (id="xeplr-connections-add")' },
  { selector: '#xeplr-connections-list', label: 'The list of connections (id="xeplr-connections-list")', when: (c) => Boolean(c.list) },
  { selector: '#xeplr-connections-types [data-xeplr-type]', label: 'A button per type to choose from (data-xeplr-type="<name>", inside id="xeplr-connections-types")', when: (c) => Boolean(c.picking && c.types) },
  ...CONNECTION_FORM_RULES
]
