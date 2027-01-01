# Spec Delta

## ADDED Requirements

### Requirement: Lines connect requirements with their evidence
Where there is room for two columns, the page of an analyzed vacancy SHALL show each cited fact once and connect every match with the facts it cites. Gaps SHALL have no line. The same connections SHALL be available as text to screen readers and wherever there is no room for lines.

#### Scenario: Shared fact
- **WHEN** two matches cite the same fact
- **THEN** the fact is shown once, with a line from each match

#### Scenario: One match in focus
- **WHEN** a user points at a match or reaches it with the keyboard
- **THEN** its lines and facts stand out from the others

#### Scenario: Narrow space
- **WHEN** there is no room for two columns
- **THEN** the facts are listed inside each match, without lines

#### Scenario: Changed or missing evidence
- **WHEN** a cited fact was edited or deleted after the run
- **THEN** the same notes are shown as without lines

#### Scenario: Size changes
- **WHEN** the window, the text size or the font changes the position of a box
- **THEN** the lines still end at their boxes
