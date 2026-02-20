// Default collections available for wrapping
export const DEFAULT_COLLECTIONS = [
  { address: '0xabcdb5710b88f456fed1e99025379e2969f29610', name: 'radbro' },
  { address: '0x3bfc3134645ebe0393f90d6a19bcb20bd732964f', name: 'radcats' },
  { address: '0xbfe47d6d4090940d1c7a0066b63d23875e3e2ac5', name: 'schizo' },
  { address: '0x5af0d9827e0c53e4799bb226655a1de152a425a5', name: 'milady' },
  { address: '0xd3d9ddd0cf0a5f0bfb8f7fceae075df687eaebab', name: 'remi' },
  { address: '0x4cc2c3518b1a5b782fa6c5bde80b7388fd8c674f', name: 'kagami' },
  { address: '0x09f66a094a0070ebddefa192a33fa5d75b59d46b', name: 'yayo' },
  { address: '0xeed41d06ae195ca8f5cacace4cd691ee75f0683f', name: 'ciga' },
  { address: '0x348db1bd5f6cf3c9c511845743d4816a081d8c58', name: 'retart' },
  { address: '0x7011ee079f579eb313012bddb92fd6f06fa43335', name: 'yume' },
  { address: '0x6873e99fb85de770cc89fa37bc9c859fc2ebaf60', name: 'shishi' },
  { address: '0x8f7a232af2347cc5c9c3a245c2f163d248178eaa', name: 'oekaki' },
  { address: '0xee7d1b184be8185adc7052635329152a4d0cdefa', name: 'kaki' },
  { address: '0x8fc0d90f2c45a5e7f94904075c952e0943cfccfd', name: 'pixelady' },
  { address: '0xb08b6f73825016e3a2c18d4e7366c38a38e0f9f5', name: 'ugly waifus' },
  { address: '0xd73bb29704cc0db4fcbe0864f8c7eb57a18b7433', name: 'remicat' },
  { address: '0x8ffc6bfbce284b508f0e53b8599f8f03ffeb452f', name: 'mi note 2' },
  { address: '0x7a76f709fb84a784a9984fd63f177d92a235fc95', name: 'goobers' },
  { address: '0x5751c59e5cd4b11cd2521a7dcfe7f3ba135b0413', name: '404' },
  { address: '0xd3607bc8c7927b348bac50dc224c28e3ce933ca6', name: 'nonon' },
  { address: '0xb59cf4c60ed239f913219b1ae2fd2dfb1a1b02f2', name: 'love idols' },
  { address: '0x7ff771b03145770402918d8003e4c27141334a90', name: 'sprotoladies' },
  { address: '0x1e71ea45fb939c92045ff32239a8922395eeb31b', name: 'rwok' },
  { address: '0x5683607a0bd06e0ace67b531d32e6dc6807e8e68', name: 'moelady' },
  { address: '0x3fc3a022eb15352d3f5e4e6d6f02bbfc57d9c159', name: 'molady' },
  { address: '0x13b58991ded462090229427ecbbb7e7f99571a6d', name: 'kawamii' },
  { address: '0xeb3b0ac9e4829a92e964e723efda9104ce0de5ec', name: 'janklers' },
  { address: '0x3319197b0d0f8ccd1087f2d2e47a8fb7c0710171', name: 'hypio' },
  { address: '0x49de69f69cd6c4bbb533083c234c5e1e80ca5465', name: 'pp' },
  { address: '0x2fc722c1c77170a61f17962cc4d039692f033b43', name: 'aura' },
  { address: '0x39dac0b2943757c6e53c3a1f02eb75330128c159', name: 'shiro 2' },
  { address: '0x495f947276749ce646f68ac8c248420045cb7b5e', name: 'shiro 1' },
  { address: '0xc374a204334d4edd4c6a62f0867c752d65e9579c', name: 'aeons' },
  { address: '0xeeca64ea9fcf99a22806cd99b3d29cf6e8d54925', name: 'sprotogremlins' },
  { address: '0x8397ed907408dc67186406936dba89466843f410', name: 'network spirituality' },
  { address: '0x486bda3013ff013c0dae9abb2c8d234cad9c5f7b', name: 'hashlady' },
];

// Get collections from localStorage or return defaults
export const getCollections = () => {
  try {
    const stored = localStorage.getItem('zylla_collections');
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Error loading collections:', error);
  }
  return DEFAULT_COLLECTIONS;
};

// Save collections to localStorage
export const saveCollections = (collections) => {
  try {
    localStorage.setItem('zylla_collections', JSON.stringify(collections));
  } catch (error) {
    console.error('Error saving collections:', error);
  }
};

