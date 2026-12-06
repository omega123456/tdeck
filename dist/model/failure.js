export const failureIn = (suite, testFailure) => ({
    suite: suite,
    location: testFailure.location,
    test: testFailure.test,
    message: testFailure.message,
});
