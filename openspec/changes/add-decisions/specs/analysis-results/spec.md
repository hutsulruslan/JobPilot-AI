# Spec Delta

## MODIFIED Requirements

### Requirement: The user sees all their vacancies by result
The home page SHALL list the user's vacancies, and only theirs. First come those without a decision, grouped as Apply, Consider, Skip and Not analyzed, in this order, then the groups Later, Applied and Not for me. The last two SHALL be closed at first and show their number. Each entry SHALL say how many requirements are supported and how many gaps there are.

#### Scenario: Vacancies in different states
- **WHEN** a user has analyzed, waiting, claimed and failed vacancies
- **THEN** the analyzed ones without a decision appear under their recommendation, and the others under Not analyzed with their own state

#### Scenario: Nothing to show
- **WHEN** the user has no vacancies
- **THEN** the page says so instead of showing empty groups

#### Scenario: After a decision
- **WHEN** a user marks a vacancy as not for them
- **THEN** it moves from its group to Not for me, and its page stays open

#### Scenario: Everything is decided
- **WHEN** no vacancy needs a decision
- **THEN** the page says so and still offers the other groups

#### Scenario: Open vacancy in a closed group
- **WHEN** a user opens the address of a vacancy that is in a closed group
- **THEN** the group is open and the vacancy is marked in it

### Requirement: The origin of a text is stated
The page of a vacancy SHALL say whether the assistant copied the text, JobPilot took it from the source, or the user added it.

#### Scenario: Added by Claude
- **WHEN** a user opens a vacancy that an assistant copied
- **THEN** the source is named with a link, and the page says that the assistant copied the text

#### Scenario: Taken from the feed
- **WHEN** a user opens a vacancy from Djinni
- **THEN** the source is named with a link, and the page says that JobPilot took the text from it

#### Scenario: Added by the user
- **WHEN** a user opens a vacancy that they added
- **THEN** the page says that they added the text, and names the source with a link only if it has an address
