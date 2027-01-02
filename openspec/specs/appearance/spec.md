# appearance Specification

## Purpose

Gives users control over theme and motion, with the setting of their device as the default.

## Requirements

### Requirement: The user can choose the theme
The settings page SHALL offer System, Light and Dark. System SHALL follow the device, and an explicit choice SHALL win over it.

#### Scenario: Explicit choice
- **WHEN** a user whose device is dark chooses Light
- **THEN** every page is light at once and after a reload, without showing the dark one first

### Requirement: The user can choose the motion
The settings page SHALL offer System, On and Off for motion. System SHALL follow the device, and an explicit choice SHALL win over it. Without motion, every page SHALL have the same content and functions.

#### Scenario: Off
- **WHEN** a user chooses Off
- **THEN** nothing on any page moves or fades, and the evidence lines are complete at once

#### Scenario: On against the device
- **WHEN** the device asks for reduced motion and the user chooses On
- **THEN** the animations run

### Requirement: Motion never gets in the way
Animations SHALL end by themselves within one second, SHALL NOT repeat, and SHALL NOT move text that is being read, the focus or the layout. Controls SHALL work while an animation runs.

#### Scenario: Another vacancy
- **WHEN** a user opens another vacancy before the lines of the first one are complete
- **THEN** it opens at once

### Requirement: Choices belong to the browser
The choices SHALL be stored in the browser only and SHALL hold nothing but the chosen values. An unknown stored value SHALL count as System.

#### Scenario: Changed by hand
- **WHEN** the stored value is replaced with other text
- **THEN** the page follows the device, and the text appears nowhere in the page
