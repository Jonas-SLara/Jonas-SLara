SELECT
    p.id,
    p.status,
    c.nome AS cliente,
    e.rua,
    e.cidade,
    pr.nome AS produto,
    ip.quantidade,
    ip.valor,
    pm.codigo AS promocao,
    en.nome AS entregador
FROM pedido p
JOIN cliente c ON c.id = p.cliente_id
JOIN endereco e ON e.id = p.endereco_id
JOIN item_pedido ip ON ip.pedido_id = p.id
JOIN produto pr ON pr.id = ip.produto_id
LEFT JOIN promocao pm ON pm.id = p.promocao_id
LEFT JOIN entregador en ON en.id = p.entregador_id
WHERE p.id = 1001;