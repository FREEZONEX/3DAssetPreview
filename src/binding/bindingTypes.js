/**
 * @typedef {{ code: number, data: BindingConfig, msg: string }} BindingDataResponse
 *
 * @typedef {Object} BindingConfig
 * @property {ModelConfig} model
 * @property {MqttConfig} mqtt
 * @property {TopicMapping=} topicMapping
 * @property {string=} device
 * @property {boolean=} applyFactorToRotation
 *
 * @typedef {Object} ModelConfig
 * @property {string=} id
 * @property {string=} name
 * @property {string} fileUrl
 * @property {number} height
 * @property {{ list: NodeBinding[] }} nodes
 *
 * @typedef {Object} NodeBinding
 * @property {string=} nodeID
 * @property {string=} path
 * @property {string=} name
 * @property {"rotation"|"translation"} type
 * @property {string} value
 * @property {string=} axis
 * @property {number|string} factor
 * @property {"mm"|"cm"|"m"|""=} unit
 * @property {number=} min
 * @property {number=} max
 * @property {number=} offset
 *
 * @typedef {Object} MqttConfig
 * @property {string} host
 * @property {number=} wsPort
 * @property {number=} wssPort
 * @property {string=} path
 * @property {string} clientId
 * @property {string} username
 * @property {string=} password
 * @property {string=} topic
 *
 * @typedef {Object} TopicMapping
 * @property {string=} topicId
 * @property {string} topic
 */

export {};

