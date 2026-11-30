# Reservas-Labs
Proyecto de Pruebas de Software 
## Definición de Hecho

Una Historia de Usuario se considera completada cuando:

- Cumple todos los criterios de aceptación establecidos.
- El código compila y se ejecuta correctamente.
- La funcionalidad fue probada por el equipo.
- Los casos de prueba definidos fueron ejecutados.
- No existen errores conocidos que impidan utilizar la funcionalidad.
- Los commits correspondientes están registrados en Azure Repos.
- Los commits están relacionados con el PBI correspondiente.
- La funcionalidad se encuentra integrada en la rama principal.
- La documentación fue actualizada.
- La funcionalidad puede ser demostrada correctamente.

---

# Sistema de Reservas de Laboratorios

Proyecto desarrollado para el curso **ISW-622 - Pruebas de Software** de la Universidad Técnica Nacional.

El sistema permite administrar progresivamente la reserva de laboratorios, aplicando pruebas de software, control de versiones y aseguramiento de calidad.

## Tecnologías

- **Frontend:** React + Vite
- **Backend:** C# / ASP.NET Core Web API
- **Base de datos:** SQL Server
- **Control de versiones:** Git, GitHub y Azure DevOps
- **Pruebas:** xUnit, Postman y Azure Test Plans

## Arquitectura

```text
Frontend → API

API → Application
API → Infrastructure

Application → Infrastructure
Infrastructure → Domain

Application → Domain

Domain → sin dependencias de otras capas

Infrastructure → SQL Server
```

- Domain: entidades, reglas de negocio, DTOs y resultados.
- Application: interfaces de servicios, casos de uso, Mapster y DI.
- Infrastructure: contratos de persistencia y seguridad, EF Core, repositorios, hashing, JWT, migraciones y seeders.
- API: controladores, JWT, configuración y composición.
- Tests: pruebas unitarias e integración ligera.

Los proyectos conservan sus nombres de ensamblado y se organizan así:

```text
Backend/SistemaReservas.API/
  SistemaReservas.API.slnx
  src/
    SistemaReservas.API/
    SistemaReservas.Application/       Interfaces, Implementation, Mapper, DI
    SistemaReservas.Domain/            DTO, Entities, Rules
    SistemaReservas.Infrastructure/    Interfaces, Implementation, Data, DI
  tests/
    SistemaReservas.Tests/
```

Tests referencia los cuatro proyectos. Los contratos de persistencia, seguridad y
base de datos pertenecen a Infrastructure; los contratos de casos de uso, a
Application. Mapster se configura y compila en `AddApplication()`. Los servicios
devuelven DTOs públicos de Domain, sin navegaciones ni datos privados de usuarios.
`AppDbContext`, sus configuraciones, migraciones y seeders están en
Infrastructure/Data. El orquestador ejecuta usuarios, laboratorios y disponibilidades
en ese orden, conservando los datos existentes.

## Requisitos

Antes de ejecutar el proyecto se requiere:

- .NET SDK
- Node.js y npm
- SQL Server
- SQL Server Management Studio
- Git
- Visual Studio o Visual Studio Code

# Ejecución del proyecto

## 1. Base de datos

La base de datos se crea con las **migraciones de EF Core** (code-first); no hace falta ejecutar scripts a mano.

La base de datos utilizada es:

```text
LaboratorioOBLD
```

La conexión se encuentra en:

```text
Backend/SistemaReservas.API/src/SistemaReservas.API/appsettings.json
```

Configuración actual:

```json
"DefaultConnection": "Server=localhost;Database=LaboratorioOBLD;Trusted_Connection=True;TrustServerCertificate=True;"
```

> Si la instancia de SQL Server utiliza otro nombre, se debe modificar `Server` en la cadena de conexión.

Las migraciones se aplican con la herramienta `dotnet-ef`, que debe ser de la versión 10.0.12 (la misma de EF Core en el proyecto). Para instalarla o actualizarla:

```powershell
dotnet tool install --global dotnet-ef --version 10.0.12
dotnet tool update --global dotnet-ef --version 10.0.12
```

Los comandos de EF se ejecutan desde la raíz del repositorio. Con SQL Server en ejecución, crear o actualizar la base de datos:

```powershell
dotnet ef database update --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext
```

> **Importante:** si la base de datos se creó antes con `database/database.sql`, se debe recrear con las migraciones. Esto borra los datos locales:
>
> ```powershell
> dotnet ef database drop -f --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext
> dotnet ef database update --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext
> ```

Al ejecutar el backend en ambiente de desarrollo, `EfDatabaseSeeder` agrega los datos de prueba que falten (no borra nada):

- Los [usuarios de prueba](#usuarios-de-prueba).
- Los laboratorios de Software y de Redes.
- Si no hay horarios de hoy en adelante, horarios para mañana y pasado mañana en cada laboratorio: de 08:00 a 12:00 "Disponible" y de 13:00 a 15:00 "No disponible".

Para revisiones o despliegues manuales, el script SQL generado a partir de las migraciones está en:

```text
Backend/SistemaReservas.API/src/SistemaReservas.Infrastructure/Data/Migrations/InitialCreate.sql
```

Si se agrega una migración, el script se regenera desde la raíz del repositorio con:

```powershell
dotnet ef migrations script --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext --output .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\Data\Migrations\InitialCreate.sql
```

El archivo `database/database.sql` se conserva solo como referencia histórica; ya no se usa para crear la base de datos.

---

## 2. Ejecutar Backend

Desde la raíz del proyecto:

```powershell
cd ".\Backend\SistemaReservas.API\src\SistemaReservas.API"
dotnet run
```

El backend se ejecutará normalmente en:

```text
http://localhost:5282
```

Para comprobar la conexión con SQL Server:

```text
http://localhost:5282/db-test
```

Debe responder:

```text
Conexión con SQL Server exitosa.
```

La terminal del backend debe permanecer abierta.

---

## 3. Ejecutar Frontend

Abrir otra terminal:

```powershell
cd ".\frontend"
npm.cmd install
npm.cmd run dev
```

Abrir en el navegador:

```text
http://localhost:5173
```

> `npm.cmd install` solo es necesario la primera vez o cuando cambien las dependencias.

## Usuarios de prueba

En ambiente de desarrollo se crean automáticamente los siguientes usuarios si no existen:

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `1234` | Administrador |
| `usuario` | `1234` | Usuario |

Las contraseñas se almacenan utilizando hash y no como texto plano.

## Administración de usuarios, laboratorios y horarios

En el panel de **Administrador**, abre **Usuarios** para crear una cuenta con
nombre, nombre de usuario y contraseña. La persona puede iniciar sesión de
inmediato con el rol `Usuario` y escribir su correo al reservar.

En **Laboratorios**, usa **Agregar laboratorio** e indica el nombre, la ubicación
y la capacidad. El laboratorio empieza habilitado. Usa **Configurar horarios**
para agregar la primera franja que podrán reservar los usuarios.

En **Horarios**, selecciona un laboratorio y una fecha para crear o editar
franjas entre las 7:00 a. m. y las 9:00 p. m. Las franjas del mismo laboratorio
pueden ser contiguas. Si un cambio deja una reserva activa sin disponibilidad,
la aplicación conserva el horario vigente y muestra el motivo.

# HU1 - Inicio de sesión

Actualmente se encuentra implementado:

- Inicio de sesión.
- Validación de credenciales.
- Roles `Administrador` y `Usuario`.
- Identificación del usuario autenticado.
- Contraseñas mediante hash.
- Control de intentos fallidos.
- Bloqueo temporal después de 5 intentos incorrectos.

## Pruebas principales HU1

| Caso | Resultado esperado |
|---|---|
| Credenciales válidas | Permite acceso |
| Contraseña incorrecta | Rechaza acceso |
| Usuario inexistente | Rechaza acceso |
| Login Administrador | Identifica rol Administrador |
| Login Usuario | Identifica rol Usuario |
| 5 intentos incorrectos | Bloquea temporalmente al usuario |
| Login correcto | Reinicia intentos fallidos |

# HU4 - Registrar una reserva

El usuario autenticado registra una reserva indicando laboratorio, fecha y horario. Tareas: AB#62, AB#63, AB#64 y AB#66.

## Pruebas principales HU4

- Campos obligatorios: sin datos, datos completos y laboratorio inválido.
- El servicio guarda la reserva con el usuario autenticado y no guarda si hay errores de validación.
- Confirmación en pantalla con laboratorio, fecha y horario de la reserva.

# HU5 - Validar horario de reserva

La reserva solo se acepta si la fecha y el horario son válidos. Tareas: AB#65, AB#67, AB#68, AB#69, AB#70 y AB#71.

## Pruebas principales HU5

- Hora final: requerida, igual o menor que la inicial, y válida.
- Fecha: ayer se rechaza; hoy y mañana se aceptan.
- Horario de funcionamiento (07:00 a 21:00): dentro del rango, justo de apertura a cierre, antes de abrir y después de cerrar.
- Duración máxima (4 horas): menor, exacta al máximo (válida) y un minuto de más (inválida).
- Frontend: los mismos casos en `validarReserva`, con el motivo de rechazo bajo el campo.

# HU6 - Evitar conflictos entre reservas

No se permite reservar un laboratorio que ya tiene una reserva activa en ese horario. Tareas: AB#74 y AB#75.

## Pruebas principales HU6

- Traslape: parcial por el inicio o por el final, contenida, contenedora e idéntica (hay conflicto); consecutivas y separadas (no hay conflicto).
- Servicio: rechaza la reserva traslapada con el mensaje de conflicto, acepta la consecutiva y no consulta conflictos si los datos son inválidos.

# Gestión de Reservas (Administrador)

El Administrador consulta las reservas de todos los usuarios, registra una a nombre de otro usuario y cancela cualquiera. Se abre desde la tarjeta **Gestión de Reservas** del inicio, visible solo para ese rol. Por ahora no incluye aprobación de solicitudes: las reservas se confirman al registrarse (estados `Activa` y `Cancelada`).

| Endpoint | Rol | Descripción |
|---|---|---|
| `GET /api/reservas` | Administrador | Todas las reservas, con laboratorio y responsable. |
| `POST /api/reservas/gestion` | Administrador | Registra una reserva para el usuario indicado en `username`. Aplica las mismas reglas de horario, disponibilidad y conflictos que `POST /api/reservas`. |
| `POST /api/reservas/{id}/cancelar` | Administrador o propietario | Cancela la reserva (ya existente, HU8). |

En pantalla se puede filtrar por texto (responsable, usuario o laboratorio), estado, laboratorio y fecha.

## Pruebas principales

- Servicio: lista todas las reservas, registra con el usuario indicado, rechaza usuario vacío o inexistente y conserva las validaciones de fecha, horario y conflicto.
- Controlador: acciones exclusivas del rol Administrador, `200` con los nombres JSON del contrato, `201` al registrar y `400` con los errores.
- Repositorio: trae las reservas de todos los usuarios con laboratorio y usuario, ordenadas por fecha y hora.
- Frontend: filtros, cancelación con confirmación, formulario de nueva reserva y navegación desde el inicio.

# Ejecución rápida

Una vez configurado el proyecto, normalmente solo se necesitan dos terminales:

### Terminal 1

```powershell
cd ".\Backend\SistemaReservas.API\src\SistemaReservas.API"
dotnet run
```

### Terminal 2

```powershell
cd ".\frontend"
npm.cmd run dev
```

Luego ingresar a:

```text
http://localhost:5173
```

### Pruebas

Al recibir cambios en `develop` o `main`, el pipeline de Azure usa un agente
Windows del grupo `Default`. Compila en Release, ejecuta las pruebas de backend
con cobertura OpenCover para SonarQube Cloud y verifica las pruebas, el lint y la
compilación del frontend. La ejecución espera hasta que haya un agente en línea
y disponible, y el análisis usa la conexión de servicio `SonarQubeCloud`. Para
validar PR antes de integrar, configura **Build validation** en la rama de destino.

Para añadir la integración con SQL Server, los recorridos HTTP y k6, inicia una
ejecución manual y activa `ejecutarSuitesComplementarias`. El trabajo adicional
corre en Ubuntu hospedado por Microsoft, en paralelo con el trabajo de Windows.
Requiere que la organización tenga capacidad para agentes hospedados.

Los recorridos funcionales comprueban roles, reservas, confirmación local de
correo, reinicio de la API y cancelación. Usan SQL Server en Docker con una base
desechable que se crea con las migraciones. k6 consulta el catálogo de esa API
local con dos usuarios virtuales durante 15 segundos.

Para ejecutarlos desde la raíz en Linux o WSL con Docker, Node 22 y .NET 10:

```bash
dotnet build Backend/SistemaReservas.API/src/SistemaReservas.API/SistemaReservas.API.csproj -c Release
RESERVAS_RESULTADOS="$(mktemp -d)" bash tests/functional/run-ci.sh
```

Las pruebas de backend, frontend e integración con SQL Server también pueden
ejecutarse por separado desde la raíz:

```powershell
dotnet test .\Backend\SistemaReservas.API\tests\SistemaReservas.Tests\SistemaReservas.Tests.csproj
npm.cmd --prefix .\frontend test
# Requiere Docker con contenedores Linux.
dotnet test .\Backend\SistemaReservas.API\tests\SistemaReservas.IntegrationTests\SistemaReservas.IntegrationTests.csproj
```

La configuración de cobertura está en
`Backend/SistemaReservas.API/tests/SistemaReservas.Tests/coverlet.runsettings`.
Para comprobar las migraciones y el modelo sin aplicar cambios a la base de datos:

```powershell
dotnet ef migrations list --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext --no-connect
dotnet ef migrations has-pending-model-changes --project .\Backend\SistemaReservas.API\src\SistemaReservas.Infrastructure\SistemaReservas.Infrastructure.csproj --startup-project .\Backend\SistemaReservas.API\src\SistemaReservas.API\SistemaReservas.API.csproj --context AppDbContext
```

Detalle de las pruebas y la cobertura: [Wiki – Pruebas de unidad – Taller V](https://dev.azure.com/mazunigaal/Laboratorio%20OBLD/_wiki/wikis/Laboratorio-OBLD.wiki/3/Pruebas-de-unidad-%E2%80%93-Taller-V)

### Correo de confirmación

El formulario pide el correo de la persona responsable. Cuando un administrador
registra una reserva para otra persona, debe indicar el correo de esa persona.
La API guarda primero la reserva e informa el resultado del envío en
`estadoCorreo`. Los clientes anteriores pueden omitir el campo `correo`.

En Development, la configuración inicial guarda el mensaje en un archivo
`.eml` dentro de `.correo-pruebas`, en el directorio desde el que arranca la API.
Para entregar correos reales, configura estas variables en el entorno del backend:

- `CorreoReservas__Modo=Smtp`
- `CorreoReservas__Host`, `CorreoReservas__Puerto` (587 por defecto) y `CorreoReservas__Remitente`
- `CorreoReservas__Usuario` y `CorreoReservas__Clave`, cuando el servidor requiera autenticación

El transporte utiliza STARTTLS de forma predeterminada. Guarda las credenciales
en el gestor de secretos del entorno y usa un remitente autorizado por el proveedor.

# Problemas comunes

### `npm.ps1 cannot be loaded`

Utilizar:

```powershell
npm.cmd install
npm.cmd run dev
```

### Error `ENOENT package.json`

El comando de npm debe ejecutarse dentro de:

```text
Reservas-Labs/frontend
```

### El frontend abre en `5174`

El backend actualmente permite CORS desde:

```text
http://localhost:5173
```

Por lo tanto, se recomienda liberar el puerto `5173` antes de ejecutar Vite.

### No conecta a SQL Server

Comprobar:

- SQL Server está iniciado.
- Existe `LaboratorioOBLD`.
- La cadena de conexión es correcta.
- El usuario de Windows tiene acceso a SQL Server.

# Repositorios

**GitHub**

```text
https://github.com/LuisD-Dev/Reservas-Labs
```

**Repositorio académico principal:** Azure DevOps / Azure Repos.

# Notas

Las credenciales y configuraciones actuales son únicamente para fines académicos, desarrollo y pruebas.

El proyecto continuará ampliándose durante los siguientes Sprints del curso.
