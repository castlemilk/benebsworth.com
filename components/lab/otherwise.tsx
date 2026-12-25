'use client'

import { Component, type ReactNode } from 'react'

/** Shows `instead` when its content can't be drawn, for example because its code could not be fetched. */
export class Otherwise extends Component<{ instead: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() { return this.state.failed ? this.props.instead : this.props.children }
}
