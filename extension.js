const vscode = require('vscode');
const { Mistral } = require('@mistralai/mistralai');

// Создаем одну общую панель Output для нашего плагина
const outputChannel = vscode.window.createOutputChannel("AI Code Reviewer");

// Вспомогательная функция для получения API-ключа (чтобы не дублировать код)
async function getApiKey() {
    let apiKey = process.env.MISTRAL_API_KEY;
    if (!apiKey) {
        apiKey = await vscode.window.showInputBox({
            prompt: "Введите ваш MISTRAL_API_KEY для запуска анализа",
            placeHolder: "api_key_here",
            password: true
        });
    }
    return apiKey;
}

function activate(context) {
    
    // ==========================================
    // КОМАНДА 1: Полный аудит файла (Старая фича)
    // ==========================================
    let reviewFileDisposable = vscode.commands.registerCommand('ai-qa-code-reviewer.helloWorld', async function () {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('Нет активного файла для проверки.');
            return;
        }

        const codeToReview = editor.document.getText();
        const fileName = editor.document.fileName;
        const apiKey = await getApiKey();

        if (!apiKey) {
            vscode.window.showErrorMessage('API ключ не предоставлен.');
            return;
        }

        vscode.window.showInformationMessage(`Запускаю ИИ-аудит для файла: ${fileName.split('\\').pop()}`);
        
        outputChannel.show(true);
        outputChannel.clear();
        outputChannel.appendLine("====================================================");
        outputChannel.appendLine(`НАЧАЛО ПОЛНОГО АУДИТА ДЛЯ ФАЙЛА: ${fileName}`);
        outputChannel.appendLine("====================================================\n");

        try {
            const client = new Mistral({ apiKey: apiKey });
            const systemPrompt = `Ты — ведущий QA Automation Engineer. Оцени код по 6 критериям: 1.Надежность, 2.Ассерты, 3.Читаемость, 4.Тестовые данные, 5.DRY, 6.Архитектура (POM). Выведи структурированный отчет на русском языке.`;

            const response = await client.chat.complete({
                model: 'mistral-small-latest',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: `Вот код файла:\n\n${codeToReview}` }
                ]
            });

            outputChannel.clear();
            outputChannel.appendLine(response.choices[0].message.content);
            vscode.window.showInformationMessage('Полный аудит завершен!');
        } catch (error) {
            outputChannel.appendLine(`\n Ошибка: ${error.message}`);
        }
    });

    // =========================================================
    // КОМАНДА 2: Точечный рефакторинг выделенного куска (Новая фича)
    // =========================================================
    let refactorSelectionDisposable = vscode.commands.registerCommand('ai-qa-code-reviewer.refactorSelection', async function () {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('Нет активного редактора.');
            return;
        }

        // 1. Забираем ТОЛЬКО выделенный курсором текст
        const selection = editor.selection;
        const selectedCode = editor.document.getText(selection);

        // Если пользователь ничего не выделил, ругаемся
        if (!selectedCode || selectedCode.trim() === "") {
            vscode.window.showWarningMessage('Сначала выделите мышкой участок кода для рефакторинга!');
            return;
        }

        const apiKey = await getApiKey();
        if (!apiKey) return;

        vscode.window.showInformationMessage('Запускаю рефакторинг выделенного фрагмента...');
        
        outputChannel.show(true);
        outputChannel.clear();
        outputChannel.appendLine("====================================================");
        outputChannel.appendLine("ЗАПУСК ТОЧЕЧНОГО РЕФАКТОРИНГА КОДА");
        outputChannel.appendLine("====================================================\n");
        outputChannel.appendLine("Анализируем выделенный фрагмент... \n");

        try {
            const client = new Mistral({ apiKey: apiKey });
            
            // Специальный промпт, заточенный именно под улучшение кода и объяснение правок
            const refactorPrompt = `Ты — эксперт по рефакторингу кода и чистому коду (Clean Code). 
Изучи этот конкретный участок кода. Сделай его более оптимальным, читаемым и лаконичным, исправив мелкие недочеты, если они есть. 
Обязательно сохрани исходную бизнес-логику!

Выведи ответ на русском языке в следующем формате:
1. Оптимизированный вариант кода (внутри блока кода markdown).
2. Краткий список того, что именно было улучшено и почему.`;

            const response = await client.chat.complete({
                model: 'mistral-small-latest',
                messages: [
                    { role: 'system', content: refactorPrompt },
                    { role: 'user', content: `Рефактори следующий участок кода:\n\n${selectedCode}` }
                ]
            });

            outputChannel.clear();
            outputChannel.appendLine("====================================================");
            outputChannel.appendLine("ПРЕДЛОЖЕНИЕ ПО РЕФАКТОРИНГУ:");
            outputChannel.appendLine("====================================================\n");
            outputChannel.appendLine(response.choices[0].message.content);
            
            vscode.window.showInformationMessage('Рефакторинг фрагмента успешно выполнен!');
        } catch (error) {
            outputChannel.appendLine(`\nОшибка: ${error.message}`);
        }
    });

    // Регистрируем обе команды в контексте плагина
    context.subscriptions.push(reviewFileDisposable);
    context.subscriptions.push(refactorSelectionDisposable);
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
}