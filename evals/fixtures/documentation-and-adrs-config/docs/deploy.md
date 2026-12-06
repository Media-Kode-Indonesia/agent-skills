# Deploying tasks-api

1. Build the image: `docker build -t tasks-api .`
2. Mount the production `config.json` at `/app/config.json`.
3. Run the container and expose port 8080.

See the [configuration table](../README.md#configuration) for every setting.
