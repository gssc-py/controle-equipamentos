# Controle de Equipamentos

Aplicação local para controlar o estoque, as retiradas, devoluções e reservas de equipamentos escolares.

## Executar

No Replit, inicie os serviços **API Server** e **Controle de Equipamentos**. A interface usa a API local do mesmo projeto.

## Banco de dados e cópias de segurança

O banco SQLite é criado automaticamente em `artifacts/api-server/data/equipamentos-escolares.sqlite`. A primeira inicialização cria as tabelas e inclui poucos registros de exemplo, todos fictícios; a inicialização não repõe os exemplos depois que o banco já foi criado.

Esta versão não exige login. Use apenas os registros fictícios até que o acesso esteja protegido para a equipe da escola.

Para fazer uma cópia de segurança consistente, pare o serviço da API, copie `artifacts/api-server/data/equipamentos-escolares.sqlite` para um local seguro e então inicie o serviço novamente. Para restaurar, pare a API e substitua o arquivo pelo backup. O arquivo de dados fica fora dos arquivos do aplicativo e não deve ser enviado ao Git.

## Demonstração do sistema
https://drive.google.com/file/d/11KXoWI7Nj7t7oS88h4wbGZhdP1f3jK5w/view?usp=sharing

