export interface StoredReceiver {
  address: string
  share: number
  commitment?: string
}

export interface ReceiverMapping {
  splitterAddress: string
  receivers: StoredReceiver[]
  createdAt: number
}

const STORAGE_KEY_PREFIX = 'zk_splitter_receivers_'

export class ReceiverStorage {
  /**
   * Store receiver information for a ZK payment splitter
   */
  static storeReceivers(splitterAddress: string, receivers: StoredReceiver[]): void {
    const key = `${STORAGE_KEY_PREFIX}${splitterAddress}`
    const mapping: ReceiverMapping = {
      splitterAddress,
      receivers,
      createdAt: Date.now()
    }
    
    try {
      localStorage.setItem(key, JSON.stringify(mapping))
    } catch (error) {
      console.error('Failed to store receivers:', error)
      throw new Error('Failed to store receiver information')
    }
  }
  
  /**
   * Retrieve stored receivers for a ZK payment splitter
   */
  static getReceivers(splitterAddress: string): StoredReceiver[] | null {
    const key = `${STORAGE_KEY_PREFIX}${splitterAddress}`
    
    try {
      const stored = localStorage.getItem(key)
      if (!stored) return null
      
      const mapping: ReceiverMapping = JSON.parse(stored)
      return mapping.receivers
    } catch (error) {
      console.error('Failed to retrieve receivers:', error)
      return null
    }
  }
  
  /**
   * Clear stored receivers for a specific splitter
   */
  static clearReceivers(splitterAddress: string): void {
    const key = `${STORAGE_KEY_PREFIX}${splitterAddress}`
    localStorage.removeItem(key)
  }
  
  /**
   * Get all stored receiver mappings
   */
  static getAllMappings(): ReceiverMapping[] {
    const mappings: ReceiverMapping[] = []
    
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
          const stored = localStorage.getItem(key)
          if (stored) {
            const mapping: ReceiverMapping = JSON.parse(stored)
            mappings.push(mapping)
          }
        }
      }
    } catch (error) {
      console.error('Failed to get all mappings:', error)
    }
    
    return mappings.sort((a, b) => b.createdAt - a.createdAt)
  }
  
  /**
   * Clear all stored receiver mappings
   */
  static clearAll(): void {
    const keys: string[] = []
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
        keys.push(key)
      }
    }
    
    keys.forEach(key => localStorage.removeItem(key))
  }
  
  /**
   * Export all mappings as JSON
   */
  static exportMappings(): string {
    const mappings = this.getAllMappings()
    return JSON.stringify(mappings, null, 2)
  }
  
  /**
   * Import mappings from JSON
   */
  static importMappings(json: string): void {
    try {
      const mappings: ReceiverMapping[] = JSON.parse(json)
      
      mappings.forEach(mapping => {
        if (mapping.splitterAddress && mapping.receivers) {
          this.storeReceivers(mapping.splitterAddress, mapping.receivers)
        }
      })
    } catch (error) {
      console.error('Failed to import mappings:', error)
      throw new Error('Invalid import data')
    }
  }
}