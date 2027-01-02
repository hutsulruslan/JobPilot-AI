# Spec Delta

## MODIFIED Requirements

### Requirement: The user can disconnect
The system SHALL show users their connected applications and let them disconnect each one. Disconnecting SHALL ask for confirmation first, and say what stops.

#### Scenario: Disconnect
- **WHEN** a user disconnects an application and confirms it
- **THEN** it can no longer renew its access, and access it already holds ends within one hour

#### Scenario: Cancel
- **WHEN** a user cancels the confirmation
- **THEN** the application stays connected
