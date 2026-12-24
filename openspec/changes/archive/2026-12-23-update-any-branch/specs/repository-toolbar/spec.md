# Spec Delta

## ADDED Requirements

### Requirement: More ways to pull
Beside Pull, the toolbar SHALL have a menu with Update all branches. It SHALL be available whenever the repository has a remote and a commit, also when HEAD is detached. The command panel SHALL offer the same action.

#### Scenario: Detached HEAD
- **WHEN** HEAD is detached and the repository has a remote
- **THEN** Pull is disabled, and Update all branches can be chosen
