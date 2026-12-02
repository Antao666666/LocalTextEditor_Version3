FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["LocalTextEditor.Web/LocalTextEditor.Web.csproj", "LocalTextEditor.Web/"]
COPY ["LocalTextEditor.Core/LocalTextEditor.Core.csproj", "LocalTextEditor.Core/"]
RUN dotnet restore "LocalTextEditor.Web/LocalTextEditor.Web.csproj"

COPY LocalTextEditor.Web/ LocalTextEditor.Web/
COPY LocalTextEditor.Core/ LocalTextEditor.Core/
RUN dotnet publish "LocalTextEditor.Web/LocalTextEditor.Web.csproj" \
	--configuration Release \
	--output /app/publish \
	--no-restore \
	--no-self-contained

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
ENV DOTNET_RUNNING_IN_CONTAINER=true
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["sh", "-c", "exec dotnet LocalTextEditor.Web.dll --urls http://0.0.0.0:${PORT:-8080}"]
