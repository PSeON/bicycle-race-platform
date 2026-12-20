# Demo credentials

Sign in at http://localhost:8080/admin with one of these accounts:

| Role        | Username      | Password           | Can                                               |
| ----------- | ------------- | ------------------ | ------------------------------------------------- |
| Organiser   | `organiser`   | `organiser-demo`   | Set up and publish races, start and finish stages |
| Commissaire | `commissaire` | `commissaire-demo` | Record, confirm and correct results               |

**They exist only in demo mode**, which is on by default when the app runs locally. Outside demo mode, the app refuses to start with a database that contains them (SEC-10). Never use demo mode on a server that others can reach.
