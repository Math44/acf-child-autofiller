<?php
/**
 * Plugin Name: ACF Child Autofiller
 * Description: Autofill/filtrage des champs enfants ACF à partir d’un parent (entreprise) + sous-traitance, AJAX, perfs et UX.
 * Version: 2.4.2
 * Author: Consalvi Mathieu
 * License: GPL-2.0+
 * GitHub Plugin URI: https://github.com/Math44/acf-child-autofiller
 * Primary Branch: main
 */

if (!defined('ABSPATH')) exit;

require_once __DIR__ . '/inc/acf-poc-map.php';
require_once __DIR__ . '/inc/acf-poc-ajax.php';

add_action('init', function () {
    if (is_admin()) return;
    $mode = isset($_GET['mode']) ? strtolower(sanitize_text_field($_GET['mode'])) : '';
    if ($mode === 'edit') {
        setcookie('acfdpc_edit', '1', time() + 3600, '/');
    } else {
        if (!headers_sent() && isset($_COOKIE['acfdpc_edit'])) {
            setcookie('acfdpc_edit', '', time() - 3600, '/');
        }
    }
});

add_action('wp_enqueue_scripts', function () {
    $mode = isset($_GET['mode']) ? strtolower(sanitize_text_field($_GET['mode'])) : '';
    if ($mode === 'edit') {
        return;
    }

    wp_enqueue_script(
        'acf-child-autofiller',
        plugin_dir_url(__FILE__) . 'assets/js/acf-poc-parent-child.js',
        ['jquery', 'acf-input'],
        '2.4.2',
        true
    );

    wp_localize_script('acf-child-autofiller', 'ACFDPC', [
        'ajax'    => admin_url('admin-ajax.php'),
        'nonce'   => wp_create_nonce('acfdpc_nonce'),
        'mapping' => acfdpc_get_mapping_step_b(),
    ]);
});
