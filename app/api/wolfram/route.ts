import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  // Get parameters from URL
  const url = new URL(request.url);
  const query = url.searchParams.get('query');

  if (!query) {
    return NextResponse.json(
      { error: 'Query parameter is required' },
      { status: 400 }
    );
  }

  try {
    // Create prompt for math problem solving
    const prompt = `Solve this math problem step by step. Show all work and explain each step clearly.

Problem: ${query}

Please provide a detailed, step-by-step solution. If it's an equation to solve, show the steps to isolate the variable. If it's a word problem, break it down first. For calculus problems, show the work. For algebra, show the manipulations.

Format your response with clear step numbering and explanations.`;

    // Call Ollama API
    const ollamaResponse = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemma3',
        prompt: prompt,
        stream: false,
      }),
    });

    if (!ollamaResponse.ok) {
      throw new Error(`Ollama API error: ${ollamaResponse.status} ${ollamaResponse.statusText}`);
    }

    const data = await ollamaResponse.json();
    const text = data.response;

    // Process the response into steps
    const steps: string[] = [];
    steps.push(`Problem: ${query}`);

    // Split the response by lines and process
    const lines = text.split('\n').filter(line => line.trim() !== '');

    let currentStep = '';

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Check if this looks like a step header
      if (trimmedLine.match(/^(step\s*\d+|solution:|answer:|result:)/i) ||
          trimmedLine.startsWith('**') ||
          (trimmedLine.length > 0 && !trimmedLine.startsWith(' ') && currentStep.length > 100)) {

        // Save previous step if exists
        if (currentStep.trim()) {
          steps.push(currentStep.trim());
        }

        // Start new step
        currentStep = trimmedLine;
      } else if (trimmedLine.length > 0) {
        // Continue current step
        currentStep += (currentStep ? '\n' : '') + trimmedLine;
      }
    }

    // Add the last step
    if (currentStep.trim()) {
      steps.push(currentStep.trim());
    }

    // If no steps were parsed, add the full response as one step
    if (steps.length <= 1) {
      steps.push(text);
    }

    return NextResponse.json({ success: true, steps });
  } catch (error) {
    console.error('Ollama API error:', error);

    // More descriptive error message
    let errorMessage = 'An error occurred while calculating with the local AI model.';

    if (error instanceof Error) {
      if (error.message.includes('fetch')) {
        errorMessage = 'Cannot connect to Ollama. Please make sure Ollama is running and the gemma3 model is loaded.';
      } else if (error.message.includes('404')) {
        errorMessage = 'Model not found. Please ensure the gemma3 model is installed in Ollama.';
      } else {
        errorMessage = `Ollama error: ${error.message}`;
      }
    }

    return NextResponse.json(
      { success: false, steps: [errorMessage] },
      { status: 500 }
    );
  }
} 