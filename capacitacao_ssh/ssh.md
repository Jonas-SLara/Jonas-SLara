# Como configurar sua Chave ssh no github (2025)

> Linux

```bash
ssh-keygen -t ed25519 -C "meu_email_do_github@gmail.com"
```

Ele vai perguntar onde salvar:

> Enter a file in which to save the key (/home/seuuser/.ssh/id_ed25519):


Pressione ENTER (usa o caminho padrão).

Quando pedir senha, você pode:

1. apertar ENTER (sem senha) → mais prático

2. ou definir uma senha → mais seguro

Pronto: duas chaves serão criadas:

```bash
~/.ssh/id_ed25519 (privada — nunca compartilhar)

~/.ssh/id_ed25519.pub (pública — vamos colocar no GitHub)
```

## Carregar a chave no agente SSH
Um agente de chaves SSH (como o ssh-agent) é um programa que armazena chaves privadas descriptografadas em memória, permitindo o login em outros servidores sem a necessidade de digitar senhas repetidamente. Ele funciona como um serviço de login único (SSO), protegendo as chaves e permitindo sua utilização para autenticar conexões SSH de forma segura. 


```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519
```

## Copie a chave pública

```bash
cat ~/.ssh/id_ed25519.pub
```

## Adicionar a chave no GitHub

Acesse: GitHub → Settings → SSH and GPG Keys → New SSH Key

Title: “Linux Laptop” ou qualquer nome

Key type: Authentication Key

Key: cole a chave pública

Clique Add SSH key.


## Mudar o repositório para usar SSH

Entre no seu projeto local e altere a URL:

```bash
git remote set-url origin git@<seu-servidor>:<usuário>/<repositório>.git
```