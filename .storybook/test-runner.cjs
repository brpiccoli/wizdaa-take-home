/** @type {import('@storybook/test-runner').TestRunnerConfig} */
module.exports = {
  async preVisit(page) {
    await page.setViewportSize({ width: 1280, height: 720 });
  },
  testTimeout: 30_000,
};
