# app-navigation Specification

## Purpose

Lets signed-in users reach every part of JobPilot from every page, on any screen, and see where they are.

## Requirements

### Requirement: Every page has the same menu
Every page for signed-in users SHALL show a menu with Vacancies, Profile, Connections and Settings, and SHALL mark the part the user is in. The menu SHALL contain only parts that exist.

#### Scenario: Inside a part
- **WHEN** a user opens one vacancy or the form of one fact
- **THEN** the menu marks Vacancies or Profile as current

#### Scenario: Page not found or failed
- **WHEN** a page inside JobPilot is not found or cannot be loaded
- **THEN** the menu stays, so that the user can go elsewhere

### Requirement: The menu fits the screen
The menu SHALL stand at the side with names on a wide screen, as icons on a medium one, and at the bottom with icons and names on a phone. An icon without a visible name SHALL have a name for screen readers and a hint for the mouse and the keyboard.

#### Scenario: Phone
- **WHEN** a user opens any page on a screen 360 pixels wide
- **THEN** the menu is at the bottom, covers no content at the end of the page, and nothing scrolls sideways

#### Scenario: Keyboard
- **WHEN** a user moves through a page with the keyboard
- **THEN** a link to skip the menu comes first, and every entry is reachable with a visible focus

### Requirement: Connections have their own page
The connections page SHALL list the connected applications with a way to disconnect each one, and SHALL say when vacancies were last requested. It SHALL state only what JobPilot knows.

#### Scenario: Connected and used
- **WHEN** an application is connected and a run exists
- **THEN** the page names the application, the date of the approval and the time of the latest run

#### Scenario: Nothing connected
- **WHEN** no application is connected
- **THEN** the page says so, and that vacancies are analyzed only after a connection

#### Scenario: Connections cannot be loaded
- **WHEN** the list cannot be read
- **THEN** the page says so and does not claim that nothing is connected
