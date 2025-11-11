<?php
if (!defined('ABSPATH')) exit;

function acfdpc_is_edit_mode() : bool {
    if (isset($_GET['mode']) && strtolower(sanitize_text_field($_GET['mode'])) === 'edit') {
        return true;
    }
    if (!empty($_COOKIE['acfdpc_edit']) && $_COOKIE['acfdpc_edit'] === '1') {
        return true;
    }
    return false;
}

add_action('wp_ajax_acfdpc_get_parent_info', 'acfdpc_get_parent_info');
add_action('wp_ajax_nopriv_acfdpc_get_parent_info', 'acfdpc_get_parent_info');
function acfdpc_get_parent_info(){
    check_ajax_referer('acfdpc_nonce','nonce');
    $parent_id = isset($_POST['parent_id']) ? absint($_POST['parent_id']) : 0;
    $meta_key  = isset($_POST['meta']) ? sanitize_text_field($_POST['meta']) : '';
    $val = '';

    if ($parent_id && $meta_key){
        if (function_exists('get_field')) {
            $tmp = get_field($meta_key, $parent_id);
            if ($tmp !== null && $tmp !== false) $val = $tmp;
        }
        if ($val === '' || $val === null) $val = get_post_meta($parent_id, $meta_key, true);
    }

    wp_send_json(['ok'=>(bool)$val,'id'=>$parent_id,'meta'=>$meta_key,'val'=>$val]);
}

add_action('init', function(){
    if (acfdpc_is_edit_mode()) {
    }

    $map = acfdpc_get_mapping_step_b();
    foreach ($map as $g){
        $pass        = isset($g['pass']) ? (array)$g['pass'] : [];
        $link_meta   = isset($g['link_meta']) ? $g['link_meta'] : '';
        $reverse_key = isset($g['reverse_link_on_parent']) ? $g['reverse_link_on_parent'] : '';

        foreach ($pass as $child_key){

            add_filter('acf/fields/relationship/query/key='.$child_key,
              function($args, $field=null, $post_id=0) use ($link_meta, $reverse_key)
            {
                if (acfdpc_is_edit_mode()) {
                    return $args;
                }

                $ids = [];
                if (isset($_POST['company_ids'])) {
                    $ids = $_POST['company_ids'];
                    if (!is_array($ids)) {
                        $decoded = json_decode(strval($ids), true);
                        $ids = is_array($decoded) ? $decoded : [];
                    }
                } elseif (isset($_POST['company_id'])) {
                    $ids = [absint($_POST['company_id'])];
                }
                $ids = array_values(array_unique(array_filter(array_map('absint', $ids))));

                if (empty($ids)){
                    $args['post__in']       = [0];
                    $args['posts_per_page'] = 0;
                    $args['cache_results']  = false;
                    $args['update_post_meta_cache'] = false;
                    $args['update_post_term_cache'] = false;
                    return $args;
                }

                if (!empty($link_meta)) {
                    $keys = is_array($link_meta) ? array_filter(array_map('sanitize_key',$link_meta))
                                                 : [ sanitize_key($link_meta) ];

                    if ($keys) {
                        $bigOr = ['relation'=>'OR'];
                        foreach ($ids as $cid){
                            foreach ($keys as $k){
                                $bigOr[] = ['key'=>$k, 'value'=>$cid,           'compare'=>'='];
                                $bigOr[] = ['key'=>$k, 'value'=>'"'.$cid.'"',   'compare'=>'LIKE'];
                            }
                        }
                        if (!isset($args['meta_query'])) $args['meta_query'] = [];
                        $args['meta_query'][] = $bigOr;
                    }

                } elseif (!empty($reverse_key) && function_exists('get_field')) {
                    $all = [];
                    foreach ($ids as $cid){
                        $tmp = (array) get_field($reverse_key, $cid);
                        $all = array_merge($all, array_filter(array_map('absint',$tmp)));
                    }
                    $all = array_values(array_unique($all));
                    $args['post__in'] = $all ?: [0];
                    $args['orderby']  = 'post__in';
                }

                $args['posts_per_page'] = 20;
                $args['orderby']        = 'title';
                $args['order']          = 'ASC';
                $args['cache_results']          = false;
                $args['update_post_meta_cache'] = false;
                $args['update_post_term_cache'] = false;

                return $args;
            }, 10, 3);

        }
    }
});