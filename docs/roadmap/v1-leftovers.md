# v1 leftovers

- **History paging:** only the latest 50 games are listed/deletable.
- **Login rate limiting:** single shared password, public repo; mitigated by a long random password.
- **Outbox 4xx:** a game the server rejects is retried forever; quarantine using `ApiError.status`.
