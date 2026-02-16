module.exports = {
  onPreBuild({ utils }) {
    const enabled = process.env.ENABLE_SIMPLE_ANALYTICS === 'true'

    utils.status.show({
      title: 'Simple Analytics buildhooks',
      summary: enabled
        ? 'ENABLE_SIMPLE_ANALYTICS is enabled for this build.'
        : 'ENABLE_SIMPLE_ANALYTICS is not enabled for this build.'
    })
  }
}
