# OffDesktop

Desligue seu PC pelo celular, de qualquer lugar, usando um site.

## Como funciona
- O app do PC (instalador .exe) fica na bandeja do Windows e mostra um código de 10 caracteres.
- O site (pasta `docs`) abre no celular. Você digita o código e envia "Desligar agora" ou um tempo personalizado.
- Entre os dois, os comandos passam pelo serviço público ntfy.sh. Não precisa de conta nem de servidor.

## Publicar o site (GitHub Pages)
1. No repositório: Settings > Pages.
2. Em "Build and deployment", escolha "Deploy from a branch", branch `main`, pasta `/docs`, e salve.
3. Depois de 1 a 2 minutos o endereço aparece nessa página (algo como https://SEU-USUARIO.github.io/Offdesktop/).
4. Se o endereço for diferente de https://goiabss.github.io/Offdesktop/, ajuste a constante SITE_URL no início do main.js.

## Gerar o instalador do PC
Aba Actions > "Gerar instaladores" > Run workflow. O .exe fica em Releases.

## Segurança
Quem souber o código consegue desligar o PC, então não compartilhe. Para trocar o código, use o menu do ícone da bandeja > "Gerar novo código".

## Modo rede local (opcional)
Também continua disponível: abra o endereço mostrado na seção "Modo rede local" da janela do PC e use o código de 6 dígitos.
