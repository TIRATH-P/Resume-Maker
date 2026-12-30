import type { DeveloperInput, ProjectInput } from '@resume/shared';

// Copied from "Tirath - Sr. Fullstack AI_ML Developer - MT.pdf", mistakes included, so the app can point them out.
const list = (s: string) => s.split(', ');
const rows = (s: string) => s.trim().split('\n').map((x) => x.trim());

export const tirath: DeveloperInput = {
  name: 'Tirath',
  title: 'Sr Fullstack AI/ML Developer',
  experience: '6+ Years',
  education: 'BE',
  synopsis: rows(`
    Over 6 years of experience in developing dynamic and responsive web applications using React.js, Next.js, Vue.js, Node.js, Express, Python, and state management tools like Redux and MobX.
    Strong focus on Next.js development, frontend architecture, reusable components, performance optimization, accessibility, and cross-browser compatibility.
    Hands-on expertise in Node.js, Express.js, TypeScript, Python, and databases like PostgreSQL, Supabase and MongoDB.
    Proficient in building user-friendly interfaces with front-end technologies such as Next.js, React, Vite, Vue.js, TanStack Query, Tailwind CSS, Bootstrap, Radix UI, React Hook Form, Zod, Storybook, Material-UI, HTML, SCSS, CSS.
    Experience building AI-powered applications using LLMs, integrations with OpenAI, Claude and Gemini APIs and other AI models into applications to improve functionality and automate complex tasks and designing reliable backend infrastructure and supporting AI-powered product features.
    Experienced in building, and optimizing LLM integration, prompt engineering, conversational AI, RAG, machine learning, Model Context Protocol (MCP), context management, tool calling, and AI-driven automation.
    Experienced in AI-assisted development using Claude Code, GitHub Copilot, OpenAI, and Antigravity to improve development productivity, code quality, and debugging workflows.
    Familiar with developing secure user authentication, account management, transaction processing, and payment gateway integrations.
    Hands-on experience with data visualization using libraries like D3.js, creating interactive and visually appealing charts and graphs.
    Skilled in working with modern tools and technologies, including TypeScript, JSON, and REST APIs, ensuring clean, efficient, and maintainable code.
    Strong database management expertise with MongoDB and PostgreSQL, ensuring optimized data storage and retrieval.
    Hands-on experience with AWS, Azure, Docker, CI/CD automation, DevOps best practices, and multi-cloud infrastructure design, scalability, security, and system optimization.
    Experienced in collaborative development using version control systems like GitHub, GitLab, and Bitbucket, along with task management tools like Jira and Trello.
    Experienced with TanStack Query for efficient server-state management, ensuring optimal application performance and responsiveness.
    Knowledge of frontend quality assurance practices, including unit testing with Vitest and end-to-end testing with Playwright.
    Experienced in translating business and customer requirements into intuitive, user-focused features while collaborating closely with designers and backend engineers.`),
  certifications: [
    'Hackerrank Frontend Developer (React) Certificate', 'Hackerrank Node.js Certificate', 'Hackerrank Javascript Certificate',
    'Hackerrank REST API Certificate', 'Hackerrank React (Basic) Certificate', 'Hackerrank SQL (Intermediate) Certificate',
    'MongoDB MongoDB Overview Skill Badge', 'EF SET 4-skill English Test', 'freeCodeCamp B1 certificate',
  ].map((name) => ({ name, url: '' })),
  skills: [
    { group: 'Frontend Skills', items: list('React.js, Next.js, Vite, Redux, MobX, React 18, TanStack Query, Tailwind CSS, Bootstrap, Radix UI, React Hook Form, Zod, Storybook, Material-UI, HTML, SCSS, CSS, JSON, REST, PWA, Service Workers, Workbox, Web App Manifest, Offline-First Architecture, Background Sync, Push Notifications') },
    { group: 'Backend Skills', items: list('Node.js, Python, Express, REST APIs, third-party API integration') },
    { group: 'Programming Language', items: list('Javascript, Typescript') },
    { group: 'Database', items: list('MongoDB, MySQL, PostgreSQL') },
    { group: 'AI / ML Skills', items: list('LLM integration like OpenAI, Claude and Gemini APIs, ElevanLabs, OpenAI Whisper, RAG, machine learning, Model Context Protocol (MCP), context management, Automated Web Data Crawling & Processing, AI image generation, AI-driven Content Generation, Reporting & Analytics') },
    { group: 'Cloud & DevOps', items: list('AWS, Azure, Docker, Firebase, Git, GitHub, GitHub Actions, On-Premises Deployment, Application Configuration, Secure Network Environments') },
    { group: 'Code Repository', items: list('Github, Gitlab, Bitbucket') },
    { group: 'Tools', items: list('Jira, Trello, Figma, VS Code, Postman, Claude Code, GitHub Copilot, OpenAI, Cursor AI') },
  ],
  aiTools: [
    { name: 'GitHub Copilot', level: 'Advanced', usage: 'Code completion, generating TypeScript, JavaScript and Python functions, scaffolding REST APIs, suggesting implementation approaches, generating test cases, and improving development productivity.' },
    { name: 'ChatGPT', level: 'Advanced', usage: 'Researching technical solutions, debugging application issues, optimizing SQL queries, understanding unfamiliar code, generating documentation, and evaluating software design approaches.' },
    { name: 'Claude Code', level: 'Intermediate', usage: 'Understanding existing codebases, assisting with multi-file code changes, refactoring, generating automated tests, identifying potential bugs, and reviewing implementation changes.' },
    { name: 'Cursor AI', level: 'Advanced', usage: 'AI-assisted development, code navigation, generating and modifying application components, debugging, refactoring, and understanding project structures.' },
  ],
};

const project = (name: string, role: string, description: string, technologies: string, responsibilities: string): ProjectInput => ({
  name, role, description, technologies: list(technologies), responsibilities: rows(responsibilities), kind: 'client',
});

export const tirathProjects: ProjectInput[] = [
  project('CarVault AI-Powered Used-Car Inventory Discovery Chatbot', 'Senior Fullstack AI/ML Engineer',
    'CarVault is an AI-powered automotive discovery platform and conversational buying concierge designed to simplify the pre-owned vehicle search and purchasing journey. The platform aggregates live vehicle inventory from 23 national automotive platforms, including CarWale, Cars24 and Spinny, along with 20 independent car showrooms, covering 64 automotive makes and 772 vehicle models. The solution consolidates fragmented automotive inventory into a centralized, normalised search engine, enabling customers to discover relevant vehicles based on their preferences, budget and requirements. Automated ETL pipelines handle inventory extraction, data parsing, transformation, standardisation and consolidation from multiple automotive data sources. The platform incorporates an intelligent, multi-turn conversational AI Advisor powered by Retrieval-Augmented Generation (RAG), LangChain and OpenAI GPT APIs. The AI Advisor enables customers to interact using natural language, explore available vehicles, refine search criteria and receive contextually relevant recommendations based on the dynamic automotive inventory and product knowledge base. The solution leverages vector embeddings, semantic search, contextual retrieval and streaming AI responses to improve search relevance, response accuracy and conversational experience. The fullstack architecture combines a responsive Next.js frontend, Python-based FastAPI backend, PostgreSQL database and containerised services to deliver a scalable and maintainable automotive discovery ecosystem.',
    'Next.js, App Router, React, TypeScript, Python, FastAPI, PostgreSQL, ETL scrapers, Docker, OpenAI GPT APIs, LangChain, Retrieval-Augmented Generation (RAG), Prompt Engineering, Conversational AI, Vector Embeddings, Semantic Search, Contextual Retrieval, Knowledge Base Management, AI Response Evaluation, ETL Pipelines, Web Scraping, Data Extraction, Data Parsing, Data Cleansing, Data Normalisation, Data Deduplication, Canonical Data Mapping',
    `Led the design and development of the fullstack AI-powered automotive discovery platform, covering frontend development, backend services, data engineering and Generative AI integrations.
    Designed and developed responsive web application interfaces using Next.js, React, TypeScript and App Router.
    Developed conversational chatbot interfaces supporting multi-turn conversations, streaming AI responses and contextual vehicle discovery.
    Designed and implemented scalable backend services and RESTful APIs using Python and FastAPI.
    Developed automated ETL pipelines to extract, transform and consolidate vehicle inventory from multiple automotive marketplaces and independent showrooms.
    Implemented data parsing, cleansing, validation, deduplication and normalisation mechanisms to standardise automotive inventory across heterogeneous data sources.
    Developed vehicle make and model mapping mechanisms to maintain consistent canonical vehicle classifications across integrated inventory providers.
    Designed PostgreSQL database structures to manage vehicle listings, automotive metadata, inventory information and search-related data.
    Developed a Retrieval-Augmented Generation (RAG) pipeline to generate contextually relevant responses using the dynamic automotive inventory and product knowledge base.
    Implemented document preprocessing, data chunking, metadata enrichment and vector embedding generation to improve information retrieval.
    Developed semantic search and contextual retrieval mechanisms to identify relevant vehicle listings based on natural language customer queries.
    Integrated LangChain and OpenAI GPT APIs to orchestrate retrieval workflows, contextual prompt generation and conversational AI responses.
    Implemented multi-turn conversation handling to retain customer preferences and contextual information throughout the vehicle discovery journey.
    Developed prompt engineering strategies to improve response relevance, maintain contextual accuracy and minimise AI hallucinations.
    Implemented natural language-based vehicle discovery workflows covering customer preferences such as budget, vehicle make, model and other automotive attributes.
    Optimised retrieval pipelines, database queries and AI response generation workflows to improve application performance and reduce response latency.
    Developed streaming response mechanisms to provide a responsive and interactive conversational experience.
    Implemented API error handling, data validation, logging and exception management across frontend, backend and AI components.
    Containerised application services using Docker Compose to maintain consistent development and deployment environments.
    Conducted functional testing, API testing, AI response evaluation and retrieval accuracy assessments to improve overall platform reliability.
    Participated in technical architecture discussions, solution design, code reviews, performance optimisation and continuous product enhancements.
    Collaborated with product stakeholders to translate business requirements into scalable technical solutions and intelligent automotive discovery features.`),
  project('AI Meeting Notetaker', 'Senior Fullstack AI/ML Engineer',
    'It is an AI-powered meeting intelligence platform designed to automatically join, record, transcribe, and analyze Google Meet, Teams, & Zoom platform sessions. The platform leveraged containerized browser automation bots using Playwright and Chromium, integrated with FFmpeg and PulseAudio for automated audio capture and processing. Built a scalable AI-driven pipeline utilizing OpenAI Whisper for speech-to-text transcription and OpenAI LLMs for intelligent summarization, categorization, action item extraction, and meeting insights generation. Designed the system with modular microservices architecture, scalable API workflows, and cloud-ready deployment strategies to support real-time processing and future AI feature expansion.',
    'React.js, ElevenLabs, OpenAI Whisper API, OpenAI API (LLMs), Docker, FastAPI, TypeScript, PostgreSQL, REST APIs',
    `Architected an end-to-end AI-driven meeting automation platform with scalable microservices-based infrastructure.
    Designed modular API integration workflows for ElevanLabs, OpenAI Whisper and OpenAI LLM services.
    Implemented containerized browser automation using Docker, Playwright, and Chromium for autonomous meeting participation.
    Designed backend processing pipelines for audio capture, transcription, classification, and AI-powered summarization.
    Defined scalable database architecture and secure REST API communication using Supabase PostgreSQL and FastAPI.
    Optimized AI inference workflows, asynchronous task execution, and real-time processing efficiency.
    Led frontend architecture planning for a responsive React-based analytics dashboard with modern UI/UX practices.
    Established CI/CD-ready deployment strategies, container orchestration readiness, and scalable cloud infrastructure planning.
    Collaborated with engineering teams and stakeholders to align technical architecture with product scalability and business goals.
    Conducted architecture reviews, technical mentoring, and Agile sprint planning to ensure smooth project execution.`),
  project('RareForm', 'Senior Fullstack Engineer',
    'RareForm is an interactive extension and web platform that allows users to collaborate on a shared canvas, add comments, and communicate in real time.',
    'React, Next.js, Node.js, Typescript, Mobx, MuI, Radix UI, React Hook Form',
    `Served as the primary liaison with clients, translating requirements into actionable development tasks.
    Collaborated with clients to design and implement key features, ensuring adherence to high coding standards and timely delivery.
    Conducted in-depth research on technical challenges, including XPath generation and Chrome extension integration.
    Led the design and development of core features, such as a real-time messaging system and a custom settings interface, based on client input.
    Efficiently adopted and applied MobX for state management to meet evolving client requirements within tight deadlines.`),
  project('TenFunds', 'Senior Fullstack Engineer',
    'Ten application is a comprehensive platform designed to facilitate charitable giving by allowing individuals (donors) and organizations to manage their funds, make donations, and track their financial activities. The application aims to provide a seamless and secure experience for all users, with features tailored to meet their specific needs.',
    'React, Next.js, Node.js, Express.js, TypeScript, PostgreSQL, React.js, REST APIs, AWS',
    `Designed and developed backend services for frontend application.
    Built REST APIs using Node.js and Express.js for integration with the React frontend.
    Optimized code structure to adhere to best practices, improving overall performance and maintainability.
    Conducted thorough reviews and updates of the design to ensure accurate alignment with Figma specifications and maintained responsiveness across multiple devices.`),
  project('UrbanCart', 'Senior Fullstack Developer',
    'High-performance eCommerce web and mobile app platform with SFCC integration for fashion retail.',
    'React, Next.js, Node.js, Express.js, TypeScript, Redux, SFCC, REST APIs',
    `Designed and developed backend services for authentication, profiles, products, cart,, and other workflow support.
    Built REST APIs using Node.js and Express.js for integration with the React frontend.
    Built React Vite + TypeScript frontend with Redux for state management.
    Integrated SFCC APIs for live product availability updates.
    Optimized images using lazy loading and caching strategies.
    Implemented responsive layouts with CSS Grid and Flexbox.
    Collaborated with the backend team for seamless API error handling.`),
  project('StyleStream', 'Senior Fullstack Engineer',
    'Interactive live shopping platform [Azure Video Indexer + SFCC Real-Time Updates]',
    'Node.js, Vue.js, Express.js, TypeScript, SFCC, Azure Media Services, WebSockets',
    `Built REST APIs using Node.js and Express.js for integration with the React frontend.
    Integrated Azure Media Services for live stream product tagging
    Developed Azure Cognitive Search for video content discovery
    Built React overlay showing SFCC products during live streams
    Configured Azure Content Delivery Network for global streaming
    Implemented auto-generated clips using Azure Video Analyzer`),
  project('GuardHive', 'Senior Fullstack Developer',
    'GuardHive is a robust web application tailored for managing a wide range of financial and user-related activities. It handles transactions, customer information, user management, and the rules governing these operations. The platform is designed to streamline financial workflows, enforce compliance with regulatory standards, and provide detailed insights into user and transaction data. GuardHive ensures efficient and secure management of financial activities and user interactions.',
    'React, Next.js, Node.js, Express.js, Typescript, Storybook, Bootstrap, SCSS, Redux, D3.js, React Hook Forms and Yup, Maps Embed API and Leaflet',
    `Direct communication with clients to understand their requirements and translate them into actionable tasks thoroughly.
    Built REST APIs using Node.js and Express.js for integration with the React frontend.
    Built React Vite + TypeScript frontend with Redux for state management.
    Gather detailed specifications, clarify any ambiguities, and ensure a clear understanding of the client's needs and objectives. Once the requirements are well-defined.
    Independently conducted all necessary research and implemented custom integrations, such as custom maps and multi-coloured sliders, without external assistance.
    Ensured that the developed features align with the client's expectations and project goals by adhering to coding standards, optimizing code, and following best React practices. This involves designing, developing, and testing new functionalities, as well as making necessary adjustments based on client feedback.
    Maintained regular updates with the client to ensure transparency and satisfaction with the development progress.`),
  project('Trendy Threads Boutique', 'Frontend Developer',
    'An Amazon-style shopping haven tailored specifically for the fashion-forward crowd in the vibrant UAE. The platform, immersed in the world of clothing and fashion, not only offers a diverse array of products but also ensures a seamless shopping experience with advanced payment systems like Apple Pay and PayPal. What sets us apart is the innovative live influencer section, where users can tune in to their favourite influencers going live, presenting the latest brands and trends in real time.',
    'Vue, Storybook, Typescript, SCSS',
    `Played a pivotal role in the successful implementation of various cross-functional requirements in an e-commerce application.
    Ensured that their needs and objectives were met efficiently through effective coordination and collaboration with different teams.
    Made significant contributions to bug fixing and optimizing the overall workflow, enhancing the application's performance and user experience.`),
];
