#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
results="${RESERVAS_RESULTADOS:?Define RESERVAS_RESULTADOS con una carpeta temporal}"
api="Backend/SistemaReservas.API/src/SistemaReservas.API/SistemaReservas.API.csproj"
infrastructure="Backend/SistemaReservas.API/src/SistemaReservas.Infrastructure/SistemaReservas.Infrastructure.csproj"
mkdir -p "$results"
export RESERVAS_RESULTADOS="$(cd "$results" && pwd -P)"
results="$RESERVAS_RESULTADOS"
scratch="$(mktemp -d -t reservas-ci.XXXXXXXX)"
sql_container=""

cleanup() {
    if [[ -n "$sql_container" ]]; then
        docker logs "$sql_container" > "$results/sql-server.log" 2>&1 || true
        docker rm -f "$sql_container" >/dev/null || true
    fi
    rm -rf -- "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p "$scratch/pickup"
export MSSQL_SA_PASSWORD="Ci9!$(openssl rand -hex 16)"
sql_container="$(docker run --rm --detach --publish 127.0.0.1::1433 \
    --env ACCEPT_EULA=Y --env MSSQL_PID=Developer --env MSSQL_SA_PASSWORD \
    mcr.microsoft.com/mssql/server:2022-latest)"
sql_address="$(docker port "$sql_container" 1433/tcp)"
sql_port="${sql_address##*:}"
sql_ready=false
for ((attempt = 0; attempt < 45; attempt++)); do
    if docker exec --env SQLCMDPASSWORD="$MSSQL_SA_PASSWORD" \
        "$sql_container" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -l 2 -Q 'SELECT 1' >/dev/null 2>&1; then
        sql_ready=true
        break
    fi
    sleep 2
done
if [[ "$sql_ready" != true ]]; then
    echo 'SQL Server de pruebas no quedó listo. Consulta sql-server.log.' >&2
    exit 1
fi

export ConnectionStrings__DefaultConnection="Server=127.0.0.1,$sql_port;Database=ReservasFuncionales;User ID=sa;Password=$MSSQL_SA_PASSWORD;Encrypt=True;TrustServerCertificate=True;"
export ASPNETCORE_ENVIRONMENT=Development
export Jwt__Key="$(openssl rand -hex 32)"
export TZ=America/Costa_Rica
export CorreoReservas__Modo=Pickup
export CorreoReservas__Directorio="$scratch/pickup"
export RESERVAS_API_DLL="$(dirname "$api")/bin/Release/net10.0/SistemaReservas.API.dll"

dotnet tool install dotnet-ef --tool-path "$scratch/tools" --version 10.0.12
"$scratch/tools/dotnet-ef" database update --project "$infrastructure" \
    --startup-project "$api" --configuration Release --no-build

node --test --test-reporter=spec --test-reporter-destination=stdout \
    --test-reporter=junit --test-reporter-destination="$results/funcionales.xml" \
    tests/functional/reservas.test.mjs
