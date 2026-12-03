export const fields = Object.freeze({
  proficient_language: ["Most Proficient Language", "Natural Language"],
  favorite_compiler: ["Favorite Compiler", "AI"],
  programming_paradigm: ["Programming Paradigm", "Vibe Coding"],
  debugging_strategy: ["Debugging Strategy", "Ask AI Again"],
  code_written_by: ["Code Written By", "AI"],
  bugs_introduced_by: ["Bugs Introduced By", "Me"],
  favorite_ide: ["Favorite IDE", "Chat Window"],
  stack_overflow_replacement: ["Stack Overflow Replacement", "LLM"],
  primary_skill: ["Primary Skill", "Prompt Engineering"],
  code_review_strategy: ["Code Review Strategy", "Looks Good to Me"],
});

export const cards = {
  "ai-top-langs": {
    title: "Most Used Languages",
    layout: "normal",
    fields: ["proficient_language"],
  },
  "vibe-stats": {
    title: "GitHub Vibe Stats",
    fields: ["proficient_language", "favorite_compiler", "programming_paradigm"],
  },
  combined: {
    title: "GitHub Vibe Stats",
    layout: "compact",
    fields: ["proficient_language", "favorite_compiler"],
  },
};
