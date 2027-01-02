# profile Specification

## Purpose

Lets users manage the career facts that analyses may cite as evidence, so that every fact in use is one the user has stated or checked.

## Requirements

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

### Requirement: Saving a fact confirms it
The system SHALL let the user add and edit facts, and SHALL treat a fact as confirmed as soon as the user saves it.

#### Scenario: New fact
- **WHEN** a user saves a new fact
- **THEN** it appears under its kind, and the next analysis can cite it

#### Scenario: Unconfirmed fact corrected
- **WHEN** a user edits an unconfirmed fact and saves it
- **THEN** it is confirmed with the corrected text

### Requirement: The user confirms what they see
The user SHALL be able to confirm an unconfirmed fact without editing it, and the system SHALL store exactly the text that was shown.

#### Scenario: Confirm without changes
- **WHEN** a user confirms a fact from the list
- **THEN** it moves to its kind with the same text

#### Scenario: Text changed in between
- **WHEN** the stored text changed after the page was loaded and the user confirms what the page shows
- **THEN** the confirmed fact has the text that the user saw

### Requirement: Deleting needs a second step
The system SHALL delete a fact only after the user confirms it in a separate step that names the fact and says that deletion is final.

#### Scenario: Deleted fact
- **WHEN** a user deletes a fact and confirms it
- **THEN** the fact is gone, new analyses cannot cite it, and older ones say that this evidence is no longer available

#### Scenario: Cancelled
- **WHEN** a user cancels the second step
- **THEN** nothing changes

### Requirement: A fact has a fixed shape
A fact SHALL have one of the five kinds and a title of 1 to 200 characters, and MAY have details of up to 2000 characters. The database SHALL enforce this for every caller.

#### Scenario: Missing title
- **WHEN** a user saves a fact with an empty title or only spaces
- **THEN** nothing is stored, and the message stands at the title field

#### Scenario: Call past the site
- **WHEN** a user calls the database directly with an unknown kind or a text over its limit
- **THEN** nothing is stored

### Requirement: Periods use months
Experience, projects and education MAY have a start month and an end month. Skills and languages SHALL have none. A start without an end SHALL be shown as ongoing.

#### Scenario: Current job
- **WHEN** a user saves a job with a start month and no end month
- **THEN** it is shown from that month to the present

#### Scenario: Impossible period
- **WHEN** the end month is before the start month, or there is an end without a start
- **THEN** nothing is stored, and the message stands at the end month

### Requirement: The number of facts is limited
The system SHALL refuse a new fact when the user already has 100. Calls that arrive at the same moment MAY exceed the limit together.

#### Scenario: Limit reached
- **WHEN** a user with 100 facts adds another one
- **THEN** nothing is stored, and the message says that there is a limit and that deleting a fact makes room

### Requirement: Nothing typed is lost
When saving fails, the form SHALL keep everything the user typed and say what to do next.

#### Scenario: Database does not answer
- **WHEN** a save fails for a technical reason
- **THEN** the form still holds the input and says that the fact was not saved, without internal details

#### Scenario: Fact no longer exists
- **WHEN** a user saves a fact that was deleted in another window
- **THEN** the form says so and keeps the input, and no new fact is created

### Requirement: Other users' facts do not exist
The system SHALL answer a request to open, change or delete another user's fact exactly like one for a fact that does not exist.

#### Scenario: Foreign fact
- **WHEN** a user opens the address of another user's fact, or sends its id in a change
- **THEN** the answer is the same as for an unknown id, and nothing changes

### Requirement: The profile is usable for everyone
The profile pages SHALL work with a keyboard, on a screen 360 pixels wide, and in the dark and light setting of the device, with text contrast of at least 4.5 to 1. Errors and states SHALL be named in words, and errors SHALL be announced to screen readers.

#### Scenario: Keyboard only
- **WHEN** a user adds, edits and deletes a fact with the keyboard
- **THEN** everything is reachable, the focus is always visible, and closing the deletion step returns the focus to where it was
