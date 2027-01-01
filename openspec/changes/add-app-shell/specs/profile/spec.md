# Spec Delta

## MODIFIED Requirements

### Requirement: The user sees all their facts
The profile page SHALL list all facts of the user, and only theirs. Confirmed facts SHALL be grouped as Experience, Projects, Skills, Education and Languages. Facts that wait for confirmation SHALL stand beside them on a wide screen and before them on a narrow one. The page SHALL say that connected assistants read confirmed facts only.

#### Scenario: Confirmed and unconfirmed facts
- **WHEN** a user has confirmed facts and one unconfirmed fact
- **THEN** the unconfirmed one is shown apart and named as not confirmed, and the others under their kind

#### Scenario: Nothing to confirm
- **WHEN** all facts are confirmed
- **THEN** the page does not show an empty place for unconfirmed ones

#### Scenario: Empty profile
- **WHEN** the user has no facts
- **THEN** the page says that vacancies cannot be analyzed without confirmed facts, and offers to add the first one

#### Scenario: Loading fails
- **WHEN** the facts cannot be read
- **THEN** the page says so and offers to try again, and does not look like an empty profile
