CIRCUIT — HOW TO RUN (source folder)
====================================

Requirements: Docker Desktop (Docker Engine + Docker Compose v2). No Node.js, no npm install.

Run, from this folder (the one that contains docker-compose.yml):

    docker compose up -d

The first start builds the images and downloads the dependencies, so it takes several
minutes. Data is seeded automatically. When `docker compose ps` shows the three api
containers as "healthy", open:

    Website:   http://localhost:8080
    Admin:     http://localhost:8080/admin   (admin@circuit.local / Admin@123)
    Customer:  customer@circuit.local / Customer@123
    E-mails:   http://localhost:8025         (demo inbox, no login)

Reset to the initial demo data:   docker compose down -v && docker compose up -d

All accounts, discount codes, guest checkout, scaling checks and the bonus features are
described in ../Readme.txt (the Readme next to this folder).
