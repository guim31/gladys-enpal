# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-15

### Added

- Enpal solar installations read locally from the InfluxDB 2 database of the
  Enpal Box (address, port, token, organisation, bucket, read interval of 15 s
  to 5 min).
- A device for the installation: solar production, home consumption, grid
  exchange (signed, import and export apart), today's solar production and
  home consumption, and the indexes of solar production, home consumption,
  grid import and export for energy tracking.
- A battery device when the box reports one: level, charge and discharge
  power, energy stored, charge and discharge indexes, temperature.
- An Enpal wallbox device when the box reports one: charging power and energy
  charged (read only).
- A "Test the connection" button that says what the box gives, or why it
  fails.
- An "Enpal overview" dashboard widget: live solar, home, grid and battery,
  today's energy, battery direction, wallbox charging; every optional block
  can be hidden.
- Scene triggers when the box stops answering and answers again, and a scene
  action that reads the box at once and gives its main values to the scene.
- Texts and documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-enpal/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-enpal/releases/tag/v1.0.0
