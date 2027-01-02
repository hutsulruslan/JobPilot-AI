# Spec Delta

## MODIFIED Requirements

### Requirement: The origin of a text is stated
The page of a vacancy from a search SHALL say beside the link to the original whether the assistant copied the text or JobPilot took it from the source.

#### Scenario: Added by Claude
- **WHEN** a user opens a vacancy that an assistant copied
- **THEN** the source is named with a link, and the page says that the assistant copied the text

#### Scenario: Taken from the feed
- **WHEN** a user opens a vacancy from Djinni
- **THEN** the source is named with a link, and the page says that JobPilot took the text from it

## ADDED Requirements

### Requirement: A missing company is stated
The list and the page of a vacancy SHALL say that the company is not named when it is unknown.

#### Scenario: Vacancy without a company
- **WHEN** a user opens a vacancy without a company
- **THEN** the page says "Company not named" in its place
