# Spec Delta

## ADDED Requirements

### Requirement: Clients can find out how to sign in
A refusal for a missing or invalid token SHALL point to a public document that names this endpoint and the service that issues access for it.

#### Scenario: First contact
- **WHEN** a client without a token calls the endpoint and follows the pointer in the 401 answer
- **THEN** it receives the exact address of the endpoint and of the sign-in service, without needing a token

#### Scenario: Each environment names itself
- **WHEN** the document is read on staging and on a local machine
- **THEN** each names its own endpoint and its own sign-in service
