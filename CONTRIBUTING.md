# Contributing

Bug reports, ideas and pull requests are welcome.

## Before you start
- For a bug or a small fix, open a pull request directly.
- For a new feature, open an issue first so we can agree on the approach.
- Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Set up
Follow the [quick start](README.md#quick-start). You need Node.js 24, Python 3.14 and MongoDB.

## Make a change
1. Branch from `main`.
2. Keep the change focused, and match the style of the code around it.
3. Add or update a test when behaviour changes.
4. Run the checks for the parts you touched:

| Part | Checks |
| --- | --- |
| `Frontend/` | `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` |
| `Backend/` | `npm test` |
| `DataFetcher/` | `python -m unittest discover -s tests` |

5. Open a pull request that says what changed and how you checked it. Add a screenshot for visual changes.

## Common tasks
- **Change the stock list:** edit `shared/stocks.json`. The loader, the pages and the sitemap all read it.
- **Change the logo:** edit `Frontend/public/favicon.svg` and `Frontend/src/components/Logo.jsx`, then run `npm run icons` in `Frontend/`.
- **Refresh the social images:** run `npm run og` in `Frontend/` with the app running.

By contributing you agree that your work is released under the [MIT License](LICENSE), and that you follow the [code of conduct](CODE_OF_CONDUCT.md).
