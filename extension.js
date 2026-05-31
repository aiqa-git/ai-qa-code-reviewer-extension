const vscode = require('vscode');
const { Mistral } = require('@mistralai/mistralai');

// Создаем панель Output в VS Code, куда будет выводиться отчет
const outputChannel = vscode.window.createOutputChannel("AI Code Reviewer");

function activate(context) {
    // Регистрируем команду, которую мы настроили в package.json
    let disposable = vscode.commands.registerCommand('ai-qa-code-reviewer.helloWorld', async function () {
        
        // 1. Проверяем, открыт ли вообще какой-то файл в редакторе
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('Нет активного файла для проверки. Откройте файл с тестами!');
            return;
        }

        // 2. Получаем текст (код) из открытого файла
        const codeToReview = editor.document.getText();
        const fileName = editor.document.fileName;

        // 3. Пытаемся получить API-ключ из настроек или окружения
        // Для простоты плагина мы попросим пользователя ввести его, если его нет
        let apiKey = process.env.MISTRAL_API_KEY;
        
        if (!apiKey) {
            apiKey = await vscode.window.showInputBox({
                prompt: "Введите ваш MISTRAL_API_KEY для запуска анализа",
                placeHolder: "api_key_here",
                password: true // скрывать ввод звездочками
            });
        }

        if (!apiKey) {
            vscode.window.showErrorMessage('API ключ не предоставлен. Проверка отменена.');
            return;
        }

        // Показываем уведомление о начале работы ИИ
        vscode.window.showInformationMessage(`Запускаю ИИ-аудит для файла: ${fileName.split('\\').pop()}`);
        
        // Открываем нашу панель Output и очищаем её перед новым отчетом
        outputChannel.show(true);
        outputChannel.clear();
        outputChannel.appendLine("====================================================");
        outputChannel.appendLine(`🤖 НАЧАЛО АУДИТА КОДА ДЛЯ ФАЙЛА: ${fileName}`);
        outputChannel.appendLine("====================================================\n");
        outputChannel.appendLine("Ждем ответ от Mistral AI (это может занять несколько секунд)... \n");

        try {
            // 4. Инициализируем клиент Mistral AI
            const client = new Mistral({ apiKey: apiKey });

            // Наш жесткий системный промпт с 6 QA-критериями
            const systemPrompt = `Ты — ведущий QA Automation Engineer и эксперт по обеспечению качества кода. Твоя задача — провести строгое код-ревью предоставленного файла автотестов.
Оцени код по следующим 6 критериям:
1. Надежность и стабильность тестов (защита от flaky тестов, асинхронность, ожидания Playwright).
2. Ассерты и проверяемость результата (правильные assertions со смысловыми сообщениями).
3. Читаемость и намерение кода (Clear Intent, структура тест-кейсов, шаги test.step, именование).
4. Хардкод и тестовые данные (изоляция данных, отсутствие зашитых строк/паролей).
5. Повторяемость и DRY (минимизация дублирования, вынос общих фикстур).
6. Архитектура тестов (соблюдение паттерна Page Object Model и разделение ответственности).

Выведи подробный, структурированный отчет на русском языке. Укажи на ошибки, если они есть, и похвали за хорошие практики.`;

            // 5. Отправляем запрос к нейросети
            const response = await client.chat.complete({
                model: 'mistral-small-latest', // быстрая и точная модель для кода
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: `Вот код файла для проверки:\n\n${codeToReview}` }
                ]
            });

            // 6. Выводим результат ревью прямо в панель VS Code
            const reviewResult = response.choices[0].message.content;
            
            outputChannel.clear(); // убираем строку ожидания
            outputChannel.appendLine("====================================================");
            outputChannel.appendLine(`📋 ОТЧЕТ ОБ АУДИТЕ КОДА ОТ MISTRAL AI:`);
            outputChannel.appendLine("====================================================\n");
            outputChannel.appendLine(reviewResult);
            outputChannel.appendLine("\n====================================================");
            outputChannel.appendLine("🎉 Аудит успешно завершен!");
            
            vscode.window.showInformationMessage('Код-ревью успешно завершено! Отчет выведен в панель Output.');

        } catch (error) {
            // Обработка ошибок сети или API ключа
            outputChannel.appendLine(`\n❌ Произошла ошибка при обращении к API: ${error.message}`);
            vscode.window.showErrorMessage('Не удалось выполнить ревью кода. Подробности в панели Output.');
        }
    });

    context.subscriptions.push(disposable);
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
}