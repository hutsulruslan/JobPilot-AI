# web-protection Specification

## Purpose

Protects a publicly reachable JobPilot from embedding, injected scripts and excessive requests.

## Requirements

### Requirement: Pages allow only JobPilot's own scripts
Every page SHALL tell the browser to run only scripts that JobPilot itself put on the page.

#### Scenario: Injected script
- **WHEN** a script that JobPilot did not add ends up in a page
- **THEN** the browser does not run it

### Requirement: Pages cannot be embedded
The system SHALL forbid other sites to show JobPilot pages inside their own.

#### Scenario: Approval page in a frame
- **WHEN** another site embeds the approval page
- **THEN** the browser does not show it

### Requirement: Requests are limited
A deployed environment SHALL limit how many requests one address can send to the sign-in page and the MCP endpoint.

#### Scenario: Too many requests
- **WHEN** one address exceeds the limit
- **THEN** further requests are refused with 429 until the window ends, and other addresses are not affected
