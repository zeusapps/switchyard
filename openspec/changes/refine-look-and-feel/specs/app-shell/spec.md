# Spec Delta

## ADDED Requirements

### Requirement: Consistent controls
Controls with the same purpose SHALL look and behave the same in the sidebar, graph, details panel, file list and both diff views, in the light and the dark theme. Text SHALL keep a contrast of at least 4.5:1 against its background. A control that shows only an icon SHALL have a name for screen readers and on hover.

#### Scenario: Same kind of control
- **WHEN** the details panel, the code diff and the rendered Markdown diff are shown in either theme
- **THEN** their buttons, switches and section headings share the same height, text size, corner and states for hover, focus, pressed and disabled

#### Scenario: Small window
- **WHEN** the window has its minimum size
- **THEN** every control stays reachable and no text covers another

### Requirement: Shortcuts behind a dialog
While a question, a menu or the command panel is open, the app's other shortcuts SHALL NOT act on the window behind it, and the keyboard focus SHALL stay inside it. Only one of them SHALL be open at a time.

#### Scenario: Shortcut during a question
- **WHEN** the question about closing a tab is shown and the user presses Ctrl+W, Ctrl+Tab or Ctrl+F
- **THEN** nothing happens in the window behind it and no second question appears

#### Scenario: Escape
- **WHEN** a file's diff is open under the command panel and the user presses Escape once
- **THEN** only the command panel closes
