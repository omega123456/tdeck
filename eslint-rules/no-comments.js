const SHEBANG = 'Shebang';

const isShebang = (comment) => comment.type === SHEBANG;

export const noComments = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow comments so the code has to explain itself.',
    },
    messages: {
      comment:
        'Make the code explain itself through names and structure instead of a comment.',
    },
    schema: [],
  },
  create: (context) => ({
    Program: () =>
      context.sourceCode
        .getAllComments()
        .filter((comment) => !isShebang(comment))
        .forEach((comment) =>
          context.report({ loc: comment.loc, messageId: 'comment' }),
        ),
  }),
};
