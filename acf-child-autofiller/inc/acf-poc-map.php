<?php
if (!defined('ABSPATH')) exit;

function acfdpc_get_mapping_step_b() {
    return [
        'field_0' => [
            'listen'         => 'field_67adcdee9b359',
            'sub_flag_key'   => 'field_67adce867822c',
            'sub_list_key'   => 'field_67adce5d7822b',
            'fill'           => [
                ['acf_key' => 'field_67af55a17dc2e', 'with_parent_key' => 'field_67aa84b2a249c'],
                ['acf_key' => 'field_67af5a078d03b', 'with_parent_key' => 'field_67aa84b2a249c'],
            ],
            'pass'           => ['field_67af55a17dc2e', 'field_67af5a078d03b'],
            'link_meta'      => ['nw_people_corporation'],
        ],
    ];
}
