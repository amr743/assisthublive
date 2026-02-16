module.exports = {
  onPreBuild({ utils }) {
    utils.status.show({
      title: 'Neon buildhooks',
      summary: 'Local build plugin initialized.'
    })
  }
}
