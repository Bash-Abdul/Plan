# Notifications

The owning account receives an inbox row once per eligible in-app reminder. Notification records retain the display title, source ID, module and date. Deleted activities and hidden modules stay readable as history with their source link suppressed. Inbox reads use a UUID cursor scoped to the account, with an indexed date and ID order. Reading one item or reading all is idempotent. In-app and email preferences are checked again at delivery.

The bell polls an account-scoped unread count while the app is visible. Opening the inbox loads recent notifications with bounded pages. Read mutations invalidate both queries. Links open the owning planner record, and the settings page controls the reminder channels.
