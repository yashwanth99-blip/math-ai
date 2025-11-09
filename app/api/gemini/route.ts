import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get('query');

  if (!query) {
    return NextResponse.json(
      { error: 'Query parameter is required' },
      { status: 400 }
    );
  }

  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Gemini API key not configured' },
      { status: 500 }
    );
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const prompt = `Solve this math problem step by step. Show all work and explain each step clearly.

Problem: ${query}

Please provide a detailed, step-by-step solution. If it's an equation to solve, show the steps to isolate the variable. If it's a word problem, break it down first. For calculus problems, show the work. For algebra, show the manipulations.

Format your response with clear step numbering and explanations.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    const steps: string[] = [];
    steps.push(`Problem: ${query}`);

    const lines = text.split('\n').filter((line: string) => line.trim() !== '');

    let currentStep = '';

    for (const line of lines) {
      const trimmedLine = line.trim();

      if (trimmedLine.match(/^(step\s*\d+|solution:|answer:|result:)/i) ||
          trimmedLine.startsWith('**') ||
          (trimmedLine.length > 0 && !trimmedLine.startsWith(' ') && currentStep.length > 100)) {

        if (currentStep.trim()) {
          steps.push(currentStep.trim());
        }

        currentStep = trimmedLine;
      } else if (trimmedLine.length > 0) {
        currentStep += (currentStep ? '\n' : '') + trimmedLine;
      }
    }

    if (currentStep.trim()) {
      steps.push(currentStep.trim());
    }

    if (steps.length <= 1) {
      steps.push(text);
    }

    return NextResponse.json({ success: true, steps });
  } catch (error) {
    console.error('Gemini API error:', error);

    let errorMessage = 'An error occurred while calculating with Gemini AI.';

    if (error instanceof Error) {
      if (error.message.includes('API key')) {
        errorMessage = 'Invalid Gemini API key. Please check your configuration.';
      } else if (error.message.includes('quota')) {
        errorMessage = 'API quota exceeded. Please try again later.';
      } else {
        errorMessage = `Gemini error: ${error.message}`;
      }
    }

    return NextResponse.json(
      { success: false, steps: [errorMessage] },
      { status: 500 }
    );
  }
}
